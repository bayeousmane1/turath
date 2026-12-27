package org.turath.app;

import android.app.Activity;
import android.net.Uri;
import android.content.Intent;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.util.Collections;
import java.util.Set;

/** Separate origin, no native microphone bridge, no access to the local collection. */
public final class CommunityActivity extends Activity {
    static final String ORIGIN = "community.turath.invalid";
    static final String API = "fsktclgccjayztlmorwy.supabase.co";
    static final String ENTRY = "https://" + ORIGIN + "/assets/community/index.html";
    private static final Set<String> ASSETS = Collections.unmodifiableSet(new java.util.HashSet<>(java.util.Arrays.asList(
        "/assets/community/index.html", "/assets/community/community.css", "/assets/community/community-api.mjs",
        "/assets/community/community-ui.mjs", "/assets/community/community-config.mjs", "/assets/community/wird-file.mjs")));
    private WebView web;
    private String pendingScript; private boolean loaded;
    static final String RETURN_SCHEME = "org.turath.cercle";
    /** Google or Facebook sign-in opens in the browser, only for this project and this return address. */
    static boolean oauthStart(Uri u) {
        if(!secureHost(u,API) || !"/auth/v1/authorize".equals(u.getEncodedPath())) return false;
        String provider=u.getQueryParameter("provider");
        return ("google".equals(provider)||"facebook".equals(provider)) &&
            (RETURN_SCHEME+"://auth").equals(u.getQueryParameter("redirect_to")) &&
            "s256".equals(u.getQueryParameter("code_challenge_method"));
    }
    static boolean wirdDone(Uri u) {
        if(!secureHost(u,ORIGIN) || !"/actions/wird-done".equals(u.getEncodedPath())) return false;
        String s=u.getQueryParameter("s");
        return s!=null && s.length()<900000;
    }
    private void receive(Intent i) {
        if(i==null)return;
        Uri data=i.getData();
        if(Intent.ACTION_VIEW.equals(i.getAction()) && data!=null && RETURN_SCHEME.equals(data.getScheme()) && "auth".equals(data.getHost())) {
            String q=data.getEncodedQuery();
            if(q==null || q.length()>4096 || !q.matches("[A-Za-z0-9._~%&=+-]*")) q="error=invalid_request";
            pendingScript="window.turathOAuth&&turathOAuth("+org.json.JSONObject.quote(q)+")";
        } else {
            String wird=i.getStringExtra("wird");
            if(wird!=null && wird.length()<900000) pendingScript="window.turathWird&&turathWird("+org.json.JSONObject.quote(wird)+")";
        }
        deliver();
    }
    private void deliver() {
        if(!loaded || web==null || pendingScript==null) return;
        String script=pendingScript;pendingScript=null;
        web.evaluateJavascript(script,null);
    }
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);receive(i);}
    private ValueCallback<Uri[]> media;
    private static final String[] TYPES={"image/jpeg","image/png","image/webp","video/mp4","video/webm"};
    // A wird file for the catalogue is plain text or JSON; providers often report it as octet-stream.
    private static final String[] WIRD_TYPES={"text/*","application/json","application/octet-stream"};
    private boolean wirdFile;
    static boolean allowedType(String type,boolean wird){
        if(type==null)return wird;
        return wird?type.startsWith("text/")||java.util.Arrays.asList(WIRD_TYPES).contains(type):java.util.Arrays.asList(TYPES).contains(type);
    }
    private void finishMedia(Uri[] result){
        ValueCallback<Uri[]> pending=media;media=null;
        if(pending!=null)pending.onReceiveValue(result);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=702||media==null)return;
        if(result!=RESULT_OK||data==null||web==null||!ENTRY.equals(web.getUrl())){finishMedia(null);return;}
        try{
            android.content.ClipData items=data.getClipData();
            int n=items==null?1:items.getItemCount();
            if(n<1||n>4){finishMedia(null);return;}
            Uri[] files=new Uri[n];
            for(int i=0;i<n;i++){
                Uri u=items==null?data.getData():items.getItemAt(i).getUri();
                if(u==null||!"content".equals(u.getScheme())||u.getAuthority()==null||
                    u.getAuthority().startsWith(getPackageName())||
                    !allowedType(getContentResolver().getType(u),wirdFile)){finishMedia(null);return;}
                files[i]=u;
            }
            finishMedia(files);
        }catch(RuntimeException ignored){finishMedia(null);}
    }
    static boolean secureHost(Uri u,String host) {
        return "https".equals(u.getScheme()) && host.equals(u.getHost()) &&
               u.getPort()==-1 && u.getUserInfo()==null;
    }
    static boolean localAsset(Uri u) {
        return secureHost(u,ORIGIN) && u.getEncodedQuery()==null &&
               ASSETS.contains(u.getEncodedPath());
    }
    static boolean apiRequest(Uri u,String method,boolean mainFrame) {
        if(mainFrame || !secureHost(u,API)) return false;
        String path=u.getEncodedPath();
        if(path==null || path.contains("..") || path.contains("%") || path.contains("\\"))return false;
        if(!path.startsWith("/auth/v1/") && !path.startsWith("/rest/v1/"))return false;
        return "GET".equals(method)||"POST".equals(method)||"PATCH".equals(method)||
               "DELETE".equals(method)||"PUT".equals(method)||"OPTIONS".equals(method)||"HEAD".equals(method);
    }
    private static WebResourceResponse denied(){
        return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",
            Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);
        Button close=new Button(this);close.setText("‹   Bibliothèque");
        close.setAllCaps(false);close.setTextSize(16);close.setTextColor(0xfff9e6bb);
        close.setGravity(android.view.Gravity.CENTER_VERTICAL|android.view.Gravity.START);
        int padding=(int)(20*getResources().getDisplayMetrics().density);
        close.setPadding(padding,0,padding,0);
        close.setBackgroundColor(0xff0a352f);close.setElevation(0);
        close.setContentDescription("Retour à TURÂTH");close.setOnClickListener(v->finish());
        root.addView(close,new LinearLayout.LayoutParams(-1,-2));
        web=new WebView(this);root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSafeBrowsingEnabled(true);settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        WebViewAssetLoader loader=new WebViewAssetLoader.Builder().setDomain(ORIGIN)
            .addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if(localAsset(u)&&"GET".equals(r.getMethod())){
                    if(r.isForMainFrame()&&!ENTRY.equals(u.toString()))return denied();
                    WebResourceResponse response=loader.shouldInterceptRequest(u);
                    if(response==null)return denied();
                    if(u.getPath().endsWith(".mjs"))response.setMimeType("text/javascript");
                    return response;
                }
                return apiRequest(u,r.getMethod(),r.isForMainFrame())?null:denied();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if(r.isForMainFrame() && oauthStart(u)) {
                    // Google et Facebook ramènent toujours à l'application en place : la version d'essai, posée à côté, se connecte par e-mail.
                    if(getPackageName().endsWith(".essai")){Toast.makeText(CommunityActivity.this,"Dans TURÂTH Essai, connecte-toi avec ton e-mail.",Toast.LENGTH_LONG).show();return true;}
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch(RuntimeException ignored){Toast.makeText(CommunityActivity.this,"Aucun navigateur disponible",Toast.LENGTH_SHORT).show();}
                    return true;
                }
                // Adding the administrator's authenticator: hand the otpauth link to the authenticator app.
                if(r.isForMainFrame() && r.hasGesture() && "otpauth".equals(u.getScheme()) && "totp".equals(u.getHost())) {
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}
                    catch(RuntimeException ignored){Toast.makeText(CommunityActivity.this,"Aucune application d'authentification trouvée",Toast.LENGTH_LONG).show();}
                    return true;
                }
                if(r.isForMainFrame() && r.hasGesture() && wirdDone(u)) {
                    Intent back=new Intent(CommunityActivity.this,MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
                        .putExtra("wird",u.getQueryParameter("s"));
                    startActivity(back);finish();
                    return true;
                }
                return !r.isForMainFrame()||!ENTRY.equals(u.toString());
            }
            @Override public void onPageFinished(WebView v,String url){
                loaded=ENTRY.equals(url);deliver();
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,android.net.http.SslError e){h.cancel();}
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){finish();return true;}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest r){r.deny();}
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
                if(media!=null||!ENTRY.equals(w.getUrl())||p.isCaptureEnabled()){cb.onReceiveValue(null);return true;}
                media=cb;
                String[] accept=p.getAcceptTypes();
                wirdFile=accept!=null&&java.util.Arrays.asList(accept).contains("text/plain");
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,wirdFile?WIRD_TYPES:TYPES)
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(intent,702);}catch(RuntimeException ignored){finishMedia(null);}
                return true;
            }
        });
        loaded=false;receive(getIntent());
        web.loadUrl(ENTRY);
    }
    @Override public void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override public void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override public void onDestroy(){
        finishMedia(null);
        if(web!=null){web.stopLoading();web.loadUrl("about:blank");web.clearHistory();
            if(web.getParent() instanceof ViewGroup)((ViewGroup)web.getParent()).removeView(web);
            web.destroy();web=null;}
        super.onDestroy();
    }
}

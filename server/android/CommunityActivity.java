package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.net.Uri;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.util.Collections;
import java.util.Set;

/** Tawfeex. Separate origin, no native bridge, no access to the local collection. What the page needs from the phone
 *  (going home, sharing, the microphone, a photo) follows a tap, and is asked through the ordinary WebView callbacks. */
public final class CommunityActivity extends Activity {
    static final String ORIGIN = "community.turath.invalid";
    static final String API = "fsktclgccjayztlmorwy.supabase.co";
    static final String ENTRY = "https://" + ORIGIN + "/assets/community/index.html";
    private static final Set<String> ASSETS = Collections.unmodifiableSet(new java.util.HashSet<>(java.util.Arrays.asList(
        "/assets/community/index.html", "/assets/community/community.css", "/assets/community/tawfeex.css",
        "/assets/community/community-api.mjs", "/assets/community/community-ui.mjs", "/assets/community/community-config.mjs",
        "/assets/community/tawfeex.mjs", "/assets/community/tawfeex-ecrans.mjs", "/assets/community/tawfeex-ecrire.mjs", "/assets/community/tawfeex-messages.mjs",
        "/assets/community/tawfeex-art.mjs", "/assets/community/tawfeex-regles.mjs", "/assets/community/tawfeex-fichiers.mjs", "/assets/community/wird-file.mjs")));
    /** Pictures, sounds and the short film of the example accounts, shipped with the application. */
    private static final java.util.regex.Pattern EXAMPLES=java.util.regex.Pattern.compile("/assets/community/exemples/[a-z0-9-]{1,40}\\.(webp|m4a|mp4)");
    private WebView web; private Button close;
    private String pendingScript; private boolean loaded, alive, leaving;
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
    /** Back to TURÂTH, from the page's own button. */
    static boolean homeLink(Uri u) {
        return secureHost(u,ORIGIN) && "/actions/bibliotheque".equals(u.getEncodedPath()) && u.getEncodedQuery()==null;
    }
    /** A publication to send: the page writes the message, the person chooses where it goes. */
    static String shared(Uri u) {
        if(!secureHost(u,ORIGIN) || !"/actions/partager".equals(u.getEncodedPath())) return null;
        String t=u.getQueryParameter("t");
        return t==null || t.trim().isEmpty() || t.length()>4000 ? null : t;
    }
    private void receive(Intent i) {
        if(i==null)return;
        Uri data=i.getData();
        if(Intent.ACTION_VIEW.equals(i.getAction()) && data!=null && RETURN_SCHEME.equals(data.getScheme()) && "publication".equals(data.getHost())) {
            // A shared publication, opened from its web page. The address is checked here, then by the page.
            String id=data.getQueryParameter("p");
            if(id!=null && id.matches("[A-Za-z0-9_-]{22}")) pendingScript="window.turathOuvre&&turathOuvre("+org.json.JSONObject.quote(id)+")";
        } else if(Intent.ACTION_VIEW.equals(i.getAction()) && data!=null && RETURN_SCHEME.equals(data.getScheme()) && "auth".equals(data.getHost())) {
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
    private static final int FILES=702, MICRO=703, MOST=6;
    private ValueCallback<Uri[]> media;
    private static final String[] TYPES={"image/jpeg","image/png","image/webp","video/mp4","video/webm"};
    // A wird file for the catalogue is plain text or JSON; providers often report it as octet-stream.
    private static final String[] WIRD_TYPES={"text/*","application/json","application/octet-stream"};
    private boolean wirdFile;
    static boolean allowedType(String type,boolean wird){
        if(type==null)return wird;
        return wird?type.startsWith("text/")||java.util.Arrays.asList(WIRD_TYPES).contains(type):java.util.Arrays.asList(TYPES).contains(type);
    }
    /** Photos come from the phone's own picker, which shows nothing else to the application; a wird file from its documents. */
    private Intent choose(boolean many,boolean films){
        if(wirdFile)return new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,WIRD_TYPES).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,many);
        if(Build.VERSION.SDK_INT>=33){
            Intent pick=new Intent(MediaStore.ACTION_PICK_IMAGES);
            if(!films)pick.setType("image/*");
            if(many)pick.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX,MOST).putExtra("android.provider.extra.PICK_IMAGES_IN_ORDER",true);
            return pick;
        }
        return new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(films?"*/*":"image/*").putExtra(Intent.EXTRA_MIME_TYPES,films?TYPES:new String[]{"image/jpeg","image/png","image/webp"})
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE,many);
    }
    private void refuse(){
        finishMedia(null);
        Toast.makeText(this,wirdFile?"Ce fichier n’est pas un texte. Choisis un fichier .txt, .tsv ou .json."
            :"Ce format n’est pas lu ici. Choisis une photo JPEG, PNG ou WebP, ou une vidéo MP4.",Toast.LENGTH_LONG).show();
    }
    private void finishMedia(Uri[] result){
        ValueCallback<Uri[]> pending=media;media=null;
        if(pending!=null)pending.onReceiveValue(result);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=FILES||media==null)return;
        if(result!=RESULT_OK||data==null||web==null||!ENTRY.equals(web.getUrl())){finishMedia(null);return;}
        try{
            android.content.ClipData items=data.getClipData();
            int n=items==null?1:items.getItemCount();
            if(n<1){finishMedia(null);return;}
            // The page keeps the first ones and says so; six is all a publication can hold.
            n=Math.min(n,MOST);
            Uri[] files=new Uri[n];
            for(int i=0;i<n;i++){
                Uri u=items==null?data.getData():items.getItemAt(i).getUri();
                if(u==null||!"content".equals(u.getScheme())||u.getAuthority()==null||
                    u.getAuthority().startsWith(getPackageName())||
                    !allowedType(getContentResolver().getType(u),wirdFile)){refuse();return;}
                files[i]=u;
            }
            finishMedia(files);
        }catch(RuntimeException ignored){finishMedia(null);}
    }
    /** The microphone, for a voice message: this page alone, sound alone, once the person agrees. */
    private static final String[] SOUND={PermissionRequest.RESOURCE_AUDIO_CAPTURE};
    private PermissionRequest micro;
    private boolean mayRecord(){return checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED;}
    private void askMicro(PermissionRequest r){
        if(micro!=null||web==null||!ENTRY.equals(web.getUrl())||!secureHost(r.getOrigin(),ORIGIN)||!java.util.Arrays.equals(SOUND,r.getResources())){r.deny();return;}
        if(mayRecord()){r.grant(SOUND);return;}
        micro=r;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MICRO);
    }
    @Override public void onRequestPermissionsResult(int request,String[] names,int[] answers){
        super.onRequestPermissionsResult(request,names,answers);
        if(request!=MICRO||micro==null)return;
        PermissionRequest r=micro;micro=null;
        if(mayRecord())r.grant(SOUND);else r.deny();
    }
    /** Leaving Tawfeex: TURÂTH is behind, unless the phone opened this screen alone. */
    private void home(){
        if(isTaskRoot())startActivity(new Intent(this,MainActivity.class));
        finish();
    }
    /** The page closes what it has open, one step at a time. When nothing is left, or when it no longer answers, the phone takes over. */
    @Override public void onBackPressed(){
        if(web==null||!alive){finish();return;}
        if(leaving)return;
        leaving=true;
        final Runnable enough=()->{if(leaving){leaving=false;finish();}};
        web.postDelayed(enough,1500);
        web.evaluateJavascript("window.turathBack?turathBack():''",answer->{
            if(!leaving)return;
            leaving=false;if(web!=null)web.removeCallbacks(enough);
            if(!"\"1\"".equals(answer))finish();
        });
    }
    static boolean secureHost(Uri u,String host) {
        return "https".equals(u.getScheme()) && host.equals(u.getHost()) &&
               u.getPort()==-1 && u.getUserInfo()==null;
    }
    static boolean localAsset(Uri u) {
        return secureHost(u,ORIGIN) && u.getEncodedQuery()==null && u.getEncodedPath()!=null &&
               (ASSETS.contains(u.getEncodedPath()) || EXAMPLES.matcher(u.getEncodedPath()).matches());
    }
    static boolean apiRequest(Uri u,String method,boolean mainFrame) {
        if(mainFrame || !secureHost(u,API)) return false;
        String path=u.getEncodedPath();
        if(path==null || path.contains("..") || path.contains("%") || path.contains("\\"))return false;
        if(!path.startsWith("/auth/v1/") && !path.startsWith("/rest/v1/") && !path.startsWith("/storage/v1/object/"))return false;
        return "GET".equals(method)||"POST".equals(method)||"PATCH".equals(method)||
               "DELETE".equals(method)||"PUT".equals(method)||"OPTIONS".equals(method)||"HEAD".equals(method);
    }
    private static WebResourceResponse denied(){
        return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",
            Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    // One can move inside a sound or a film: the page asks for a part and the answer names it. The stream stays whole, the WebView skips to that part by itself.
    private static WebResourceResponse partial(WebResourceResponse whole,String range){
        if(whole.getData()==null)return whole;
        java.util.Map<String,String> h=new java.util.HashMap<>();h.put("Accept-Ranges","bytes");
        java.util.regex.Matcher m=java.util.regex.Pattern.compile("bytes=(\\d{1,9})-(\\d{0,9})").matcher(range==null?"":range);
        try{
            int size=whole.getData().available(),from=m.matches()?Integer.parseInt(m.group(1)):size;
            if(from<size){
                int to=m.group(2).isEmpty()?size-1:Math.min(size-1,Integer.parseInt(m.group(2)));
                h.put("Content-Range","bytes "+from+"-"+to+"/"+size);whole.setStatusCodeAndReasonPhrase(206,"Partial Content");
            }
        }catch(java.io.IOException e){}
        whole.setResponseHeaders(h);return whole;
    }
    @Override public void onCreate(Bundle b){
        // The page follows the theme of this screen (prefers-color-scheme): the one TURÂTH has, or the phone's when a link opened Tawfeex.
        final boolean night=getIntent().getBooleanExtra("nuit",(getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES);
        setTheme(night?android.R.style.Theme_Material_NoActionBar:android.R.style.Theme_Material_Light_NoActionBar);
        super.onCreate(b);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);
        // A way out for a page that would not start. Tawfeex has its own, so this one shows only if the page stays silent.
        close=new Button(this);close.setText("‹   TURÂTH");close.setVisibility(View.GONE);
        close.setAllCaps(false);close.setTextSize(16);close.setTextColor(0xfff9e6bb);
        close.setGravity(android.view.Gravity.CENTER_VERTICAL|android.view.Gravity.START);
        int padding=(int)(20*getResources().getDisplayMetrics().density);
        close.setPadding(padding,0,padding,0);
        close.setBackgroundColor(0xff0a352f);close.setElevation(0);
        close.setContentDescription("Retour à TURÂTH");close.setOnClickListener(v->home());
        root.addView(close,new LinearLayout.LayoutParams(-1,-2));
        web=new WebView(this);root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
        web.setBackgroundColor(night?0xff04120d:0xfff8f3e6);
        web.postDelayed(()->{if(!alive)close.setVisibility(View.VISIBLE);},4000);
        WebSettings settings=web.getSettings();
        // The phone's large text: followed up to the size at which every price and every name still fits. Beyond it, the page has its own text sizes.
        settings.setTextZoom(Math.min(130,settings.getTextZoom()));
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSafeBrowsingEnabled(true);settings.setCacheMode(WebSettings.LOAD_DEFAULT);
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
                    if(u.getPath().endsWith(".m4a"))response.setMimeType("audio/mp4");
                    if(u.getPath().endsWith(".m4a")||u.getPath().endsWith(".mp4"))return partial(response,r.getRequestHeaders().get("Range"));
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
                if(r.isForMainFrame() && r.hasGesture() && homeLink(u)) {home();return true;}
                String message=r.isForMainFrame() && r.hasGesture()?shared(u):null;
                if(message!=null) {
                    try{startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,message),"Partager"));}
                    catch(RuntimeException ignored){Toast.makeText(CommunityActivity.this,"Aucune application pour partager",Toast.LENGTH_SHORT).show();}
                    return true;
                }
                return !r.isForMainFrame()||!ENTRY.equals(u.toString());
            }
            @Override public void onPageFinished(WebView v,String url){
                loaded=ENTRY.equals(url);
                if(loaded)v.evaluateJavascript("!!window.turathBack",answer->{alive="true".equals(answer);close.setVisibility(alive?View.GONE:View.VISIBLE);});
                deliver();
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,android.net.http.SslError e){h.cancel();}
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){engineStopped();return true;}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest r){askMicro(r);}
            @Override public void onPermissionRequestCanceled(PermissionRequest r){if(micro==r)micro=null;}
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
                if(media!=null||!ENTRY.equals(w.getUrl())||p.isCaptureEnabled()){cb.onReceiveValue(null);return true;}
                media=cb;
                java.util.List<String> accept=p.getAcceptTypes()==null?Collections.emptyList():java.util.Arrays.asList(p.getAcceptTypes());
                wirdFile=accept.contains("text/plain");
                try{startActivityForResult(choose(p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE,accept.contains("video/mp4")),FILES);}
                catch(RuntimeException ignored){finishMedia(null);}
                return true;
            }
        });
        loaded=false;if(b==null||!b.getBoolean("handed"))receive(getIntent());
        web.loadUrl(ENTRY);
    }
    /** The web engine stopped, most often because Android took its memory back while the person was elsewhere. Tawfeex opens again by itself, once it is in front.
     *  A second stop within half a minute leads back to TURÂTH.
     *  Nothing more is asked of the page whose engine is gone: even an empty address would start an engine for it, beside the one of the new page. */
    private static long stoppedAt;
    private boolean inFront, stopped, reopening;
    private void engineStopped(){
        long now=android.os.SystemClock.elapsedRealtime();
        boolean again=stoppedAt>0&&now-stoppedAt<30000;stoppedAt=now;alive=false;drop();
        if(again)finish();else if(inFront)getWindow().getDecorView().post(this::reopen);else stopped=true;
    }
    private void drop(){
        if(web==null)return;
        if(web.getParent() instanceof ViewGroup)((ViewGroup)web.getParent()).removeView(web);
        web.destroy();web=null;
    }
    private void reopen(){if(!isFinishing()&&!isDestroyed()){reopening=true;recreate();}}
    // What a link or a sign-in brought has been handed to the page: once reopened, it is not handed over twice.
    @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);if(reopening&&pendingScript==null)b.putBoolean("handed",true);}
    @Override public void onPause(){inFront=false;if(web!=null)web.onPause();super.onPause();}
    @Override public void onResume(){
        super.onResume();inFront=true;if(web!=null)web.onResume();
        if(stopped){stopped=false;getWindow().getDecorView().post(this::reopen);}
    }
    @Override public void onDestroy(){
        finishMedia(null);
        if(micro!=null){micro.deny();micro=null;}
        if(web!=null){web.stopLoading();web.loadUrl("about:blank");web.clearHistory();}
        drop();
        super.onDestroy();
    }
}

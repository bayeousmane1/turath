package org.turath.app;

import android.app.Activity;
import android.net.Uri;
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
        "/assets/community/community-ui.mjs", "/assets/community/community-config.mjs")));
    private WebView web;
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
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(false);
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
                return !r.isForMainFrame()||!ENTRY.equals(r.getUrl().toString());
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,android.net.http.SslError e){h.cancel();}
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){finish();return true;}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest r){r.deny();}
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){cb.onReceiveValue(null);return true;}
        });
        web.loadUrl(ENTRY);
    }
    @Override public void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override public void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override public void onDestroy(){
        if(web!=null){web.stopLoading();web.loadUrl("about:blank");web.clearHistory();
            if(web.getParent() instanceof ViewGroup)((ViewGroup)web.getParent()).removeView(web);
            web.destroy();web=null;}
        super.onDestroy();
    }
}

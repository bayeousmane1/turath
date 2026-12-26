package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.SizeF;
import android.webkit.PermissionRequest;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Orientation et autorisation de caméra pour la seule page Qibla ; position pour elle et pour trouver la ville des heures de prière.
 * Rien n'est enregistré ni envoyé : les mesures vont à la page locale, et tout s'arrête quand on la quitte.
 */
final class QiblaSensors implements SensorEventListener, LocationListener {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final int ASK_PLACE=71, ASK_CAMERA=72;
    private static final long PATIENCE=45000;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private JavaScriptReplyProxy page;
    private SensorManager sensors;
    private Sensor compass,gyro,magnet;
    private float[] north,free;
    private float field;
    private double estimate=-1;
    private int status=SensorManager.SENSOR_STATUS_ACCURACY_HIGH;
    private boolean wanted,running,locating,walking,fixed,askedWalk,again;
    private float best=Float.MAX_VALUE;
    private long sentAt;
    private final Runnable giveUp=()->{if(locating&&!walking){boolean none=!fixed;endLocation();if(none)send("{\"event\":\"nofix\"}");}};

    QiblaSensors(Activity host,WebView web){this.host=host;this.web=web;}

    void install(){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathQibla",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String raw=message.getData();
            if(raw==null||raw.length()>200)return;
            try{
                JSONObject o=new JSONObject(raw);
                String action=o.optString("action");
                // Les arrêts sont acceptés de partout : la page est peut-être déjà partie.
                if("stop".equals(action)){stop();return;}
                if("walkstop".equals(action)){if(walking)endLocation();return;}
                if(!("locate".equals(action)?onPlace():onPage()))return;
                page=reply;
                switch(action){
                    case "start":wanted=true;resume();break;
                    case "locate":locate(false,o.optBoolean("quiet",false));break;
                    case "walk":locate(true,false);break;
                    case "camera":camera();break;
                    default:
                }
            }catch(org.json.JSONException ignored){}
        });
    }

    static boolean allowedRoute(String fragment){return fragment!=null&&(fragment.equals("qibla")||fragment.matches("qibla/(boussole|ciel|carte|ra)"));}
    /* Les heures de prière demandent la position elles aussi, une fois, pour choisir la ville. Ni la boussole ni la caméra. */
    static boolean placeRoute(String fragment){return allowedRoute(fragment)||"prieres".equals(fragment)||"prieres/reglages".equals(fragment);}
    private String fragment(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")?Uri.parse(u).getFragment():null;
    }
    private boolean onPage(){return allowedRoute(fragment());}
    private boolean onPlace(){return placeRoute(fragment());}
    private void send(String json){
        if(page==null||host.isDestroyed())return;
        try{page.postMessage(json);}catch(RuntimeException ignored){}
    }
    private boolean granted(String permission){return host.checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED;}

    /* Orientation */
    void resume(){
        boolean reprendre=again;again=false;
        // La position demandée par les heures de prière, sans boussole : la recherche reprend là où l'écran éteint l'avait arrêtée.
        if(!wanted){if(reprendre&&onPlace())listen(false);return;}
        if(running)return;
        if(!onPage()){wanted=false;return;}
        if(sensors==null){
            sensors=(SensorManager)host.getSystemService(Context.SENSOR_SERVICE);
            compass=sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if(compass==null)compass=sensors.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
            magnet=sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
            // Sans magnétomètre, le vecteur de rotation n'indique aucun nord.
            if(magnet==null)compass=null;
            gyro=sensors.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
        }
        north=free=null;field=0;estimate=-1;
        for(Sensor s:new Sensor[]{compass,gyro})if(s!=null)sensors.registerListener(this,s,SensorManager.SENSOR_DELAY_GAME,main);
        if(magnet!=null)sensors.registerListener(this,magnet,SensorManager.SENSOR_DELAY_UI,main);
        running=true;
        web.setKeepScreenOn(true);
        boolean lens=host.getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY);
        send(String.format(Locale.ROOT,"{\"event\":\"ready\",\"mag\":%b,\"gyro\":%b,\"camera\":%b,\"fov\":%.1f}",compass!=null,gyro!=null,lens,lens?lensAngle():0));
        if(reprendre)listen(false);
    }
    void pause(){
        if(sensors!=null)sensors.unregisterListener(this);
        if(running)web.setKeepScreenOn(false);
        running=false;
        // Au retour, la recherche de position reprend ; une marche interrompue est à refaire.
        again=locating&&!walking;
        if(walking)send("{\"event\":\"nofix\"}");
        endLocation();
    }
    void stop(){wanted=false;pause();again=false;}

    @Override public void onSensorChanged(SensorEvent e){
        if(!running)return;
        if(e.sensor==magnet){
            float f=(float)Math.sqrt(e.values[0]*e.values[0]+e.values[1]*e.values[1]+e.values[2]*e.values[2]);
            field=field==0?f:field*.85f+f*.15f;
            status=e.accuracy;
            return;
        }
        float[] q=new float[4];
        SensorManager.getQuaternionFromVector(q,e.values.length>4?Arrays.copyOf(e.values,4):e.values);
        // Android range w en premier ; la page attend x, y, z, w.
        float[] v={q[1],q[2],q[3],q[0]};
        if(e.sensor==gyro)free=v;
        else{north=v;if(e.values.length>4&&e.values[4]>0)estimate=Math.toDegrees(e.values[4]);}
        long now=SystemClock.uptimeMillis();
        if(now-sentAt<24)return;
        sentAt=now;
        if(!onPage()){stop();return;}
        send("{\"event\":\"pose\",\"q\":"+list(north)+",\"g\":"+list(free)+String.format(Locale.ROOT,",\"status\":%d,\"est\":%.1f,\"field\":%.1f,\"rot\":%d}",Math.max(0,status),Math.max(0,estimate),field,turned()));
    }
    @Override public void onAccuracyChanged(Sensor s,int accuracy){if(s==magnet)status=accuracy;}
    private static String list(float[] v){return v==null?"null":String.format(Locale.ROOT,"[%.5f,%.5f,%.5f,%.5f]",v[0],v[1],v[2],v[3]);}
    @SuppressWarnings("deprecation")
    private int turned(){return host.getWindowManager().getDefaultDisplay().getRotation()*90;}

    /* Position */
    private void locate(boolean walk,boolean quiet){
        if(!granted(Manifest.permission.ACCESS_FINE_LOCATION)&&(walk||!granted(Manifest.permission.ACCESS_COARSE_LOCATION))){
            if(quiet)return;
            askedWalk=walk;
            host.requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},ASK_PLACE);
            return;
        }
        listen(walk);
    }
    @SuppressWarnings("MissingPermission")
    private void listen(boolean walk){
        LocationManager m=(LocationManager)host.getSystemService(Context.LOCATION_SERVICE);
        if(m==null){send("{\"event\":\"nofix\"}");return;}
        endLocation();
        boolean fine=granted(Manifest.permission.ACCESS_FINE_LOCATION);
        List<String> ways=new ArrayList<>();
        for(String p:m.getProviders(true)){
            if(LocationManager.PASSIVE_PROVIDER.equals(p))continue;
            if(LocationManager.GPS_PROVIDER.equals(p)&&!fine)continue;
            if(walk&&!LocationManager.GPS_PROVIDER.equals(p))continue;
            ways.add(p);
        }
        if(ways.isEmpty()){send("{\"event\":\"off\"}");return;}
        locating=true;walking=walk;fixed=false;
        try{
            Location last=null;
            for(String p:ways){
                if(!walk){Location l=m.getLastKnownLocation(p);if(l!=null&&(last==null||l.getTime()>last.getTime()))last=l;}
                m.requestLocationUpdates(p,1000,0,this,Looper.getMainLooper());
            }
            // Une position récente s'affiche tout de suite, puis le GPS l'affine.
            if(last!=null&&System.currentTimeMillis()-last.getTime()<1800000)report(last);
        }catch(SecurityException|IllegalArgumentException e){endLocation();send("{\"event\":\"nofix\"}");return;}
        main.postDelayed(giveUp,PATIENCE);
    }
    private void report(Location l){
        fixed=true;
        send(String.format(Locale.ROOT,"{\"event\":\"place\",\"lat\":%.6f,\"lon\":%.6f,\"acc\":%.1f,\"time\":%d}",l.getLatitude(),l.getLongitude(),l.hasAccuracy()?l.getAccuracy():0f,l.getTime()));
    }
    @Override public void onLocationChanged(Location l){
        if(!locating)return;
        if(!(walking?onPage():onPlace())){stop();return;}
        if(walking){report(l);return;}
        float acc=l.hasAccuracy()?l.getAccuracy():9999;
        if(acc<best*.8f){best=acc;report(l);}
        if(acc<=15)endLocation();
    }
    @Override public void onProviderEnabled(String provider){}
    @Override public void onProviderDisabled(String provider){}
    @Override public void onStatusChanged(String provider,int state,Bundle extras){}
    private void endLocation(){
        main.removeCallbacks(giveUp);
        if(locating){LocationManager m=(LocationManager)host.getSystemService(Context.LOCATION_SERVICE);if(m!=null)m.removeUpdates(this);}
        locating=walking=false;best=Float.MAX_VALUE;
    }

    /* Caméra : la page demande, Android autorise, l'image reste dans la page. */
    private void camera(){
        if(granted(Manifest.permission.CAMERA))send("{\"event\":\"camera\",\"ok\":true}");
        else host.requestPermissions(new String[]{Manifest.permission.CAMERA},ASK_CAMERA);
    }
    void webRequest(PermissionRequest r){
        boolean only=r.getResources().length==1&&PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0]);
        if(only&&onPage()&&(ORIGIN+"/").equals(r.getOrigin().toString())&&granted(Manifest.permission.CAMERA))r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else r.deny();
    }
    // Angle du grand côté de l'image, donné par l'objectif arrière.
    private double lensAngle(){
        try{
            CameraManager m=(CameraManager)host.getSystemService(Context.CAMERA_SERVICE);
            for(String id:m.getCameraIdList()){
                CameraCharacteristics c=m.getCameraCharacteristics(id);
                Integer facing=c.get(CameraCharacteristics.LENS_FACING);
                if(facing==null||facing!=CameraCharacteristics.LENS_FACING_BACK)continue;
                SizeF size=c.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE);
                float[] focal=c.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS);
                if(size==null||focal==null||focal.length==0)continue;
                double angle=Math.toDegrees(2*Math.atan(Math.max(size.getWidth(),size.getHeight())/2/focal[0]));
                return angle>35&&angle<110?angle:0;
            }
        }catch(Exception|LinkageError ignored){}
        return 0;
    }
    void permission(int request){
        if(request==ASK_CAMERA){send("{\"event\":\"camera\",\"ok\":"+granted(Manifest.permission.CAMERA)+"}");return;}
        if(request!=ASK_PLACE)return;
        boolean ok=granted(Manifest.permission.ACCESS_FINE_LOCATION)||!askedWalk&&granted(Manifest.permission.ACCESS_COARSE_LOCATION);
        if(ok){listen(askedWalk);return;}
        boolean forever=!host.shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_COARSE_LOCATION);
        send("{\"event\":\"denied\",\"forever\":"+forever+"}");
    }
}

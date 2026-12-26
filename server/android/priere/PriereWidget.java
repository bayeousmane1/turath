package org.turath.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Le widget de l'écran d'accueil : la prochaine prière, le temps qui reste et les cinq heures du jour. Il lit l'année d'heures que la
 * page a confiée aux rappels, et se redessine à chaque prière. Le compte à rebours est celui d'Android : il ne réveille rien.
 */
public final class PriereWidget extends AppWidgetProvider {
    static final String TIC="org.turath.app.PRIERE_TIC";
    private static final int[] CASES={R.id.priere_case0,R.id.priere_case1,R.id.priere_case2,R.id.priere_case3,R.id.priere_case4},
        NOMS={R.id.priere_nom0,R.id.priere_nom1,R.id.priere_nom2,R.id.priere_nom3,R.id.priere_nom4},
        HEURES={R.id.priere_heure0,R.id.priere_heure1,R.id.priere_heure2,R.id.priere_heure3,R.id.priere_heure4};
    /** Les quatre dessins, du plus petit au plus grand, et la place qu'il faut à chacun, en dp. */
    static final int[] DESSINS={R.layout.priere_widget_petit,R.layout.priere_widget_moyen,R.layout.priere_widget,R.layout.priere_widget_haut};
    static final int[][] TAILLES={{130,46},{250,80},{265,122},{330,164}};
    private static final int BLANC=0xFFFFFFFF,CLAIR=0xFFDDE6DC,PASSE=0xFF9FB8AA,ENCRE=0xFF06241B;

    @Override public void onReceive(Context c,Intent i){super.onReceive(c,i);if(TIC.equals(i.getAction()))peindre(c);}
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){peindre(c);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle o){peindre(c);}
    @Override public void onDisabled(Context c){AlarmManager m=c.getSystemService(AlarmManager.class);if(m!=null)m.cancel(tic(c));}

    static int[] poses(Context c){
        AppWidgetManager m=c.getSystemService(AppWidgetManager.class);
        if(m==null)return new int[0];
        try{return m.getAppWidgetIds(new ComponentName(c,PriereWidget.class));}catch(RuntimeException e){return new int[0];}
    }
    private static PendingIntent tic(Context c){
        return PendingIntent.getBroadcast(c,79,new Intent(c,PriereWidget.class).setAction(TIC),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void peindre(Context c){
        int[] ids=poses(c);
        if(ids.length==0)return;
        AppWidgetManager m=c.getSystemService(AppWidgetManager.class);
        PriereRegles.Annee a=PriereRappel.annee(c);
        long ici=PriereRappel.heure();
        for(int id:ids){
            RemoteViews v;
            if(Build.VERSION.SDK_INT>=31){
                // Android choisit lui-même le dessin qui tient, à chaque changement de taille.
                Map<SizeF,RemoteViews> tailles=new LinkedHashMap<>();
                for(int k=0;k<DESSINS.length;k++)tailles.put(new SizeF(TAILLES[k][0],TAILLES[k][1]),vue(c,a,ici,DESSINS[k]));
                v=new RemoteViews(tailles);
            }else{
                Bundle o=m.getAppWidgetOptions(id);
                v=vue(c,a,ici,dessin(o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,280),o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,120)));
            }
            try{m.updateAppWidget(id,v);}catch(RuntimeException ignored){}
        }
        // La prochaine peinture : à la prochaine prière. L'alarme n'éveille pas le téléphone, elle attend qu'on le regarde.
        AlarmManager h=c.getSystemService(AlarmManager.class);
        int[] n=a==null?null:PriereRegles.prochaine(a,ici);
        if(h==null||n==null)return;
        long t=a.instant(n[0],PriereRegles.rang(n[1]));
        try{if(PriereRappel.exact(c))h.setExact(AlarmManager.RTC,t,tic(c));else h.set(AlarmManager.RTC,t,tic(c));}catch(RuntimeException ignored){}
    }
    /** Le plus grand dessin qui tient dans cette place, en dp. */
    static int dessin(int largeur,int hauteur){
        int d=DESSINS[0];
        for(int k=1;k<DESSINS.length;k++)if(largeur>=TAILLES[k][0]&&hauteur>=TAILLES[k][1])d=DESSINS[k];
        return d;
    }
    static RemoteViews vue(Context c,PriereRegles.Annee a,long ici,int dessin){
        RemoteViews v=new RemoteViews(c.getPackageName(),dessin);
        boolean rangee=dessin!=R.layout.priere_widget_petit,lieu=rangee&&dessin!=R.layout.priere_widget_moyen;
        v.setOnClickPendingIntent(android.R.id.background,PriereRappel.ouvrir(c));
        int[] n=a==null?null:PriereRegles.prochaine(a,ici);
        if(n==null){
            v.setTextViewText(R.id.priere_nom,a==null?"Choisis ta ville":"Ouvre TURÂTH");
            v.setTextViewText(R.id.priere_heure,"");
            v.setChronometer(R.id.priere_reste,0,"",false);v.setViewVisibility(R.id.priere_reste,View.GONE);
            if(lieu)v.setTextViewText(R.id.priere_lieu,"Heures de prière");
            if(rangee)v.setViewVisibility(R.id.priere_rangee,View.GONE);
            return v;
        }
        int k=n[0];long t=a.instant(k,PriereRegles.rang(n[1]));
        v.setTextViewText(R.id.priere_nom,a.noms[n[1]]);
        v.setTextViewText(R.id.priere_heure,a.dire(k,n[1],"≈ "));
        // Sans l'autorisation des alarmes exactes, la peinture suivante peut tarder : mieux vaut pas de compte à rebours qu'un compte dépassé.
        boolean compte=PriereRappel.exact(c);
        v.setViewVisibility(R.id.priere_reste,compte?View.VISIBLE:View.GONE);
        if(compte){v.setChronometerCountDown(R.id.priere_reste,true);v.setChronometer(R.id.priere_reste,SystemClock.elapsedRealtime()+(t-ici),"dans %s",true);}
        String jour=a.hegire(k);
        if(lieu)v.setTextViewText(R.id.priere_lieu,a.lieu+(jour.isEmpty()?"":" · "+jour));
        if(!rangee)return v;
        v.setViewVisibility(R.id.priere_rangee,View.VISIBLE);
        for(int p=0;p<5;p++){
            int i=PriereRegles.rang(p);boolean la=p==n[1],passe=a.instant(k,i)<=ici;
            v.setTextViewText(NOMS[p],a.noms[p]);v.setTextViewText(HEURES[p],a.dire(k,p,"≈"));
            v.setTextColor(NOMS[p],la?ENCRE:passe?PASSE:CLAIR);v.setTextColor(HEURES[p],la?ENCRE:passe?PASSE:BLANC);
            v.setInt(CASES[p],"setBackgroundResource",la?R.drawable.priere_ici:R.drawable.priere_autre);
        }
        return v;
    }
}

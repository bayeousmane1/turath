    private static final int PAPER=0xfffaf8f2, INK=0xff123d34, SAGE=0xffe6f0e9, GOLD=0xffffe2a8, MUTED=0xff4c655d;
    private LinearLayout controls;
    private ScrollView welcome;
    private TextView pageNumber;
    private SeekBar seek;
    private Button previous,next,choose;
    private int dp(int size){return Math.round(size*getResources().getDisplayMetrics().density);}
    private TextView text(String value,int size,int color){
        TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);
        t.setGravity(android.view.Gravity.CENTER);t.setPadding(dp(6),dp(6),dp(6),dp(6));
        return t;
    }
    private Button action(String title,String description,int fg,int bg,Runnable run){
        Button b=new Button(this);
        b.setAllCaps(false);b.setText(title);b.setTextColor(fg);b.setTextSize(15);
        b.setContentDescription(description);b.setMinWidth(0);b.setMinimumWidth(0);
        b.setMinHeight(dp(48));b.setPadding(dp(10),dp(7),dp(10),dp(7));
        android.graphics.drawable.GradientDrawable surface=new android.graphics.drawable.GradientDrawable();
        surface.setCornerRadius(dp(22));surface.setColor(bg);
        b.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x4467a58a),surface,null));
        b.setElevation(0);b.setStateListAnimator(null);
        b.setOnClickListener(v->run.run());return b;
    }
    private void pick(){
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.setType("application/pdf");intent.addCategory(Intent.CATEGORY_OPENABLE);
        try{startActivityForResult(intent,31);}
        catch(android.content.ActivityNotFoundException ex){label.setText("Sélecteur de fichiers indisponible.");}
    }
    private void jump(){
        if(count==0)return;
        EditText number=new EditText(this);
        number.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        number.setHint("De 1 à "+count);
        number.setContentDescription("Numéro de page");
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(this)
          .setTitle("Aller à la page").setView(number).setPositiveButton("Ouvrir",null)
          .setNegativeButton("Annuler",null).create();
        dialog.show();
        dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            int wanted=0;
            try{wanted=Integer.parseInt(number.getText().toString());}catch(NumberFormatException ignored){}
            if(wanted<1||wanted>count){number.setError("Choisis une page de 1 à "+count);return;}
            current=wanted-1;dialog.dismiss();render();
        });
    }
    private void syncControls(){
        boolean open=count>0;
        controls.setVisibility(open?android.view.View.VISIBLE:android.view.View.GONE);
        welcome.setVisibility(open?android.view.View.GONE:android.view.View.VISIBLE);
        choose.setVisibility(open?android.view.View.VISIBLE:android.view.View.GONE);
        scroll.setVisibility(open?android.view.View.VISIBLE:android.view.View.GONE);
        if(open){
            pageNumber.setText((current+1)+" / "+count);
            seek.setMax(Math.max(0,count-1));seek.setProgress(current);
            previous.setEnabled(current>0);next.setEnabled(current+1<count);
            previous.setAlpha(current>0?1f:.46f);next.setAlpha(current+1<count?1f:.46f);
        }
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration config){
        super.onConfigurationChanged(config);
        if(count>0)image.post(this::render);
    }
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        LinearLayout root=new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(INK);setContentView(root);
        LinearLayout header=new LinearLayout(this);header.setGravity(android.view.Gravity.CENTER_VERTICAL);
        header.setPadding(dp(8),dp(6),dp(12),dp(6));header.setBackgroundColor(INK);
        header.addView(action("‹  Retour","Retour à TURÂTH",GOLD,INK,this::finish));
        TextView title=text("TURÂTH",18,GOLD);title.setTypeface(android.graphics.Typeface.SERIF,android.graphics.Typeface.BOLD);
        header.addView(title,new LinearLayout.LayoutParams(0,-2,1));
        choose=action("Ouvrir","Choisir un autre document",INK,GOLD,this::pick);header.addView(choose);
        root.addView(header);
        LinearLayout paper=new LinearLayout(this);paper.setBackgroundColor(PAPER);paper.setOrientation(LinearLayout.VERTICAL);
        root.addView(paper,new LinearLayout.LayoutParams(-1,0,1));
        label=text("Bibliothèque privée",14,MUTED);label.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);
        paper.addView(label,new LinearLayout.LayoutParams(-1,-2));
        welcome=new ScrollView(this);welcome.setFillViewport(true);
        LinearLayout intro=new LinearLayout(this);intro.setOrientation(LinearLayout.VERTICAL);
        intro.setGravity(android.view.Gravity.CENTER);intro.setPadding(dp(20),dp(10),dp(20),dp(30));
        welcome.addView(intro);
        ImageView mark=new ImageView(this);mark.setImageResource(org.turath.app.R.drawable.turath_icon);
        intro.addView(mark,new LinearLayout.LayoutParams(dp(64),dp(64)));
        TextView headline=text("Lire un PDF",32,INK);headline.setTypeface(android.graphics.Typeface.SERIF);
        intro.addView(headline);
        TextView desc=text("Choisis un livre ou un manuscrit.\nLe document reste sur cet appareil.",16,MUTED);
        desc.setPadding(0,0,0,dp(22));intro.addView(desc);
        intro.addView(action("Choisir un document","Choisir un fichier PDF",GOLD,INK,this::pick),new LinearLayout.LayoutParams(dp(235),-2));
        intro.addView(text("PDF  ·  50 Mio maximum",13,MUTED));
        paper.addView(welcome,new LinearLayout.LayoutParams(-1,0,1));
        scroll=new ScrollView(this);horizontal=new HorizontalScrollView(this);
        image=new ImageView(this);image.setAdjustViewBounds(true);
        horizontal.addView(image,new ViewGroup.LayoutParams(-2,-2));
        scroll.addView(horizontal);paper.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        controls=new LinearLayout(this);controls.setOrientation(LinearLayout.VERTICAL);controls.setPadding(dp(6),dp(4),dp(6),dp(10));
        paper.addView(controls,new LinearLayout.LayoutParams(-1,-2));
        seek=new SeekBar(this);seek.setContentDescription("Parcourir les pages");
        seek.setProgressTintList(android.content.res.ColorStateList.valueOf(INK));
        seek.setThumbTintList(android.content.res.ColorStateList.valueOf(INK));
        seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onStartTrackingTouch(SeekBar s){}
            public void onProgressChanged(SeekBar s,int i,boolean user){
                if(user){
                    pageNumber.setText((i+1)+" / "+count);
                    if(!s.isPressed()&&i<count){current=i;render();}
                }
            }
            public void onStopTrackingTouch(SeekBar s){current=s.getProgress();render();}
        });
        controls.addView(seek,new LinearLayout.LayoutParams(-1,dp(44)));
        LinearLayout row=new LinearLayout(this);controls.addView(row);
        previous=action("‹","Page précédente",INK,SAGE,()->{if(current>0){current--;render();}});
        next=action("›","Page suivante",INK,SAGE,()->{if(current+1<count){current++;render();}});
        pageNumber=action("1","Aller à la page",GOLD,INK,this::jump);
        TextView[] buttons={previous,pageNumber,next,
            action("−","Réduire",INK,SAGE,()->{zoom=Math.max(.5f,zoom/1.25f);render();}),
            action("+","Agrandir",INK,SAGE,()->{zoom=Math.min(3f,zoom*1.25f);render();}),
            action("↻","Tourner la page",INK,SAGE,()->{rotation=(rotation+90)%360;render();})};
        for(TextView v:buttons){
            LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(0,-2,v==pageNumber?2.45f:1f);
            params.setMargins(dp(2),0,dp(2),0);row.addView(v,params);
            if(v!=pageNumber)v.setTextSize(22);
        }
        syncControls();
    }

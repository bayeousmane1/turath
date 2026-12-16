    /** Peak of the latest 100 ms. Only a coarse value from 0 to 10 crosses the local bridge. */
    private void reportLevel(Session source,int peak){
        final int value=peak<64 ? 0 : Math.min(10,32-Integer.numberOfLeadingZeros(peak)-6);
        activity.runOnUiThread(()->{
            if(session!=source || !source.running.get() || source.finishing.get())return;
            if(!onLive()){stop();return;}
            try{
                JSONObject message=new JSONObject();
                message.put("event","level");
                message.put("level",value);
                source.reply.postMessage(message.toString());
            }catch(Exception ignored){}
        });
    }

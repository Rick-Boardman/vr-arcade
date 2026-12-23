import {createAudio,createWebAudioAdapter} from "./audio.js";
import {eraName} from "./nation.js";

// One user-enabled score per game. Never keep a stale fetch playing over a later era.
export function campaignScore(changed,load=loadTrack,makeContext=()=>new AudioContext()){
  let ctx,bus,buffer,era="Hearth",enabled=false,status="Off",generation=0;
  async function start(){
    const id=++generation;
    status="Loading";
    try{
      ctx??=makeContext();
      bus??=createAudio(createWebAudioAdapter({context:ctx,getBuffer:()=>buffer}),{gain:.34,maxVoices:1});
      await bus.unlock();
      // A later gesture or save load may supersede the pending decode.
      if(id!==generation)return;
      const next=await load(ctx,era);
      if(id!==generation)return;
      buffer=next;
      await bus.play(era,{loop:true});
      if(id!==generation)return;
      status=era;
    }catch(error){
      if(id!==generation)return;
      console.error("[frontier-score]",error);
      stop();enabled=false;status="Retry";
    }
    changed();
  }
  function stop(){
    generation++;bus?.stopAll();buffer=null;status="Off";
  }
  return {
    get label(){return "Music · "+status;},
    toggle(){
      enabled=!enabled;
      if(enabled)void start();else stop();
      changed();
    },
    sync(state,hidden=false){
      const next=eraName(state);
      if(!enabled){era=next;return;}
      if(hidden){if(status!=="Paused"){stop();status="Paused";}return;}
      if(era!==next||status==="Paused"){era=next;void start();}
    }
  };
}

async function loadTrack(context,era){
  const response=await fetch("assets/score/"+era.toLowerCase()+".mp3");
  if(!response.ok)throw new Error("Music "+response.status);
  return context.decodeAudioData(await response.arrayBuffer());
}

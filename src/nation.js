// Older leagues keep the original economy until a player chooses a nation.
const traditions=[["Lyra","culture"],["Flint","iron"],["Delta","chart"]];
const ages=["Hearth","Guild","Discovery"];
const governments=["Council","Crown","Republic"];
const wonders=[["Theatre","Civics"],["Observatory","Engineering"]];
const age=s=>s.known.includes("Civics")||s.known.includes("Engineering")?2:
  s.known.includes("Guilds")||s.known.includes("Drill")?1:0;
const complete=(cities,name)=>cities.some(p=>p.wonder===name&&!p.work);

function forecast(n,cities){
  if(!n||!cities.length)return {mood:n?.mood??4,charts:0,iron:0,culture:0};
  const change=[1,0,-2][n.tax]+Number(n.gov==="Council");
  const mood=Math.max(0,Math.min(6,n.mood+change));
  if(!mood)return {mood,charts:0,iron:0,culture:0};
  return {mood,charts:cities.length*n.tax+Number(n.name==="Delta"),
    iron:Number(n.gov==="Crown")+Number(n.name==="Flint"),
    culture:cities.length+Number(n.name==="Lyra")+Number(n.gov==="Republic")+
      Number(mood>=5)+2*Number(complete(cities,"Theatre"))};
}

export const eraName=s=>ages[age(s)];
export function nationView(s,{cities}){
  const l=s.borders.league,n=l.nation,next=forecast(n,cities);
  const projects=s.sites.filter(p=>p.wonder).map(p=>p.wonder+" "+
    (!cities.includes(p)?"offline":p.work?p.work+" left":"built"));
  return {
    title:(n?n.name+" · "+n.gov:"Choose one nation permanently")+" · "+ages[age(s)],
    status:n?"Tax "+n.tax+" · Happiness "+n.mood+"/6 > "+next.mood+" · Culture "+n.culture+"/36":"Bonuses apply once per turn with a city",
    progress:!n?"Found a city to collect bonuses":!cities.length?"No active city":
      !next.mood?"Unrest next turn · lower taxes":projects.join(" · ")||"Research "+s.known.length+"/9 · Iron "+(l.iron??0),
    income:"Next +"+next.charts+" charts · +"+next.iron+" iron · +"+next.culture+" culture",
    research:s.known.length,iron:l.iron??0
  };
}

export function nationOrders(s,{cities},offer,site){
  const b=s.borders,l=b.league,n=l.nation;
  const locked=s.outcome?"Campaign over":null;
  for(const [name,bonus] of traditions){
    offer(name,name+" +1 "+bonus,locked||(n?"Nation already chosen":null),()=>{
      l.nation={name,gov:"Council",mood:4,culture:0,tax:0};
      b.event=name+" joins the frontier";
    });
  }
  const closed=locked||(!n?"Choose a nation":null);
  const nextGov=governments[(governments.indexOf(n?.gov)+1)%(age(s)+1)];
  offer("reform","Adopt "+nextGov,closed||(!age(s)?"Learn Drill or Guilds":null),()=>{
    n.gov=nextGov;
  });
  offer("tax","Set tax "+(((n?.tax??0)+1)%3),closed,()=>{n.tax=(n.tax+1)%3;});
  offer("festival","Festival · 2",closed||(!cities.length?"Need an active city":n.mood===6?"Already happy":
    n.festival===b.turn?"Once per turn":s.charts<2?"Need 2 charts":null),()=>{
    n.festival=b.turn;n.mood=Math.min(6,n.mood+2);s.charts-=2;
  });
  for(const [name,tech] of wonders){
    offer(name,name+" · 6 + 1",closed||(!s.known.includes(tech)?"Research "+tech:!cities.includes(site)?"Stand in an active city":
      site.wonder?"One wonder per city":s.sites.some(p=>p.wonder===name)?"Already commissioned":
      s.charts<6||!l.iron?"Need 6 charts and 1 iron":null),()=>{
        s.charts-=6;l.iron--;site.wonder=name;site.work=3;
      });
  }
}

export function govern(s,{cities},news){
  const l=s.borders.league,n=l.nation;
  if(!n||!cities.length)return;
  const next=forecast(n,cities);
  n.mood=next.mood;
  if(!n.mood){news.push("Unrest · lower taxes or hold a festival");return;}
  s.charts+=next.charts;l.iron=(l.iron??0)+next.iron;n.culture+=next.culture;
  for(const p of cities){
    if(p.work&&--p.work===0)news.push(p.wonder+" completed");
  }
}

export function nationVictory(s,{cities}){
  const n=s.borders.league.nation;
  if(!n||n.mood<4)return null;
  if(n.culture>=36&&complete(cities,"Theatre"))return "Culture won";
  if(s.known.includes("Engineering")&&s.known.includes("Embassies")&&complete(cities,"Observatory"))return "Science won";
  return null;
}

/* ===================== JAVASCRIPT ===================== */

/* ---------- 1) PASTE YOUR SUPABASE DETAILS HERE (Project Settings > API) ---------- */
const SUPABASE_URL = "https://vfysqyshphqwueyzrkis.supabase.co";
const SUPABASE_KEY = "sb_publishable_yYQ3Z2llua1uVrk4ds3xBg_Fbdgz5fM";

/* ---------- 2) EDIT: names, images, mission, vision, objectives ---------- */
const CFG = {
  name: "National Vision Forum",
  logo: "https://picsum.photos/id/1025/100/100",
  heroImg: "https://picsum.photos/id/1067/1600/600",
  aboutImg: "https://picsum.photos/id/1011/900/600",
  avatars: "https://i.pravatar.cc/100?img=",
  tagline: "A space where young people research, debate and shape public policy.",
  mission: "To empower young people with the knowledge, skills and platform to take part in political life and public decision-making responsibly.",
  vision: "A society where young people are informed, respected and actively leading in shaping policy and governance.",
  objectives: [
    "Create a respectful space for debating political and policy issues.",
    "Produce and share youth-led research on governance and public policy.",
    "Assign and track tasks that turn ideas into action.",
    "Hold regular meetings, workshops and public dialogues.",
    "Encourage civic participation, voting and peaceful engagement."
  ],
  cats: ["Youth & Politics","Elections & Participation","Governance & Policy","Education & Jobs","Peace & Security","Rights & Inclusion"]
};

/* ---------- 3) Setup & helpers ---------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ago=iso=>{const m=Math.floor((Date.now()-new Date(iso))/6e4);if(m<1)return"just now";if(m<60)return m+" min ago";const h=Math.floor(m/60);if(h<24)return h+"h ago";return Math.floor(h/24)+"d ago"};
const today=()=>new Date().toISOString().slice(0,10);
const fmt=d=>d?new Date(d+"T00:00").toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric"}):"";
const av=id=>CFG.avatars+(([...String(id)].reduce((a,c)=>a+c.charCodeAt(0),0)%70)+1);
const cnt=x=>(x&&x[0]&&x[0].count)||0;
const link=u=>/^https?:\/\//.test(u||"")?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`:esc(u);
let tt;const toast=(m,ms=3500)=>{const t=$("toast");t.textContent=m;t.style.display="block";clearTimeout(tt);tt=setTimeout(()=>t.style.display="none",ms)};

const CONFIGURED=!SUPABASE_URL.includes("PASTE")&&!SUPABASE_KEY.includes("PASTE");
const sb=CONFIGURED?supabase.createClient(SUPABASE_URL,SUPABASE_KEY):null;
let U=null,D={topics:[],research:[],tasks:[],meetings:[],people:[]},MY={likes:new Set(),rsvps:new Set()};
let S={tab:"home",cat:"All",q:"",open:null,replies:[]};

const MODULES=[
  ["discuss","Discussions"],
  ["research","Research"],
  ["tasks","Tasks"],
  ["meetings","Meetings"]
];

const isAdmin=()=>Boolean(U&&U.role==="admin");
const getMods=person=>Array.isArray(person&&person.allowed_modules)?person.allowed_modules:[];
const hasMod=mod=>Boolean(U&&(isAdmin()||getMods(U).includes(mod)));
const canManage=item=>Boolean(U&&(isAdmin()||U.id===item.author_id));
const canManageModuleItem=(item,mod)=>Boolean(U&&(isAdmin()||hasMod(mod)||U.id===item.author_id));

const TABS=[["home","Home"],["about","About"],["discuss","Discussions"],["research","Research"],["tasks","Tasks"],["meetings","Meetings"]];
const ADD={discuss:["+ New topic","topic","m"],research:["+ Add research","research","mod"],tasks:["+ New task","task","mod"],meetings:["+ Schedule meeting","meeting","mod"]};
function canAddTab(tabKey){
  const a=ADD[tabKey];
  if(!a||!U)return false;
  if(a[2]==="m")return true;
  if(a[2]==="mod")return hasMod(tabKey);
  return isAdmin();
}

/* ---------- 4) Load data from the database ---------- */
async function load(){
  const q=[
    sb.from("topics").select("*, replies(count), likes(count)").order("created_at",{ascending:false}),
    sb.from("research").select("*").order("created_at",{ascending:false}),
    sb.from("tasks").select("*").order("due"),
    sb.from("meetings").select("*, rsvps(count)").order("date"),
    sb.from("profiles").select("*").order("name")];
  if(U){q.push(sb.from("likes").select("topic_id").eq("user_id",U.id),sb.from("rsvps").select("meeting_id").eq("user_id",U.id))}
  const r=await Promise.all(q),bad=r.find(x=>x.error&&x.error.code!=="42501");
  if(bad)toast("Database error: "+bad.error.message,10000);
  [D.topics,D.research,D.tasks,D.meetings,D.people]=r.slice(0,5).map(x=>x.data||[]);
  MY.likes=new Set(U&&r[5]?(r[5].data||[]).map(x=>x.topic_id):[]);
  MY.rsvps=new Set(U&&r[6]?(r[6].data||[]).map(x=>x.meeting_id):[]);
  if(S.open){const {data}=await sb.from("replies").select("*").eq("topic_id",S.open).order("created_at");S.replies=data||[]}
}
let setSeq=0;
async function setUser(session){
  const my=++setSeq;U=null;
  if(session){
    const {data,error}=await sb.from("profiles").select("*").eq("id",session.user.id).maybeSingle();
    if(error)toast("Profile error: "+error.message,10000);
    else if(!data)toast("No profile row found for this account. Check the profiles table.",10000);
    const md=session.user.user_metadata||{};
    U=data||{id:session.user.id,name:md.name||session.user.email,role:"member",allowed_modules:[]};
  }
  await load();
  if(my===setSeq)render();
}
async function init(){
  $("siteName").textContent=$("footName").textContent=CFG.name;document.title=CFG.name;
  $("logoImg").src=CFG.logo;$("heroImg").src=CFG.heroImg;
  $("heroTitle").textContent=CFG.name;$("heroText").textContent=CFG.tagline;
  $("year").textContent=new Date().getFullYear();
  if(!CONFIGURED){$("view").innerHTML=`<div class="card"><h2>Almost there</h2><p class="excerpt">Open this file, find <b>SUPABASE_URL</b> and <b>SUPABASE_KEY</b> near the top of the script, and paste your Supabase project details there.</p></div>`;$("tabs").innerHTML="";$("addBtn").style.display="none";return}
  sb.auth.onAuthStateChange((_e,session)=>{setTimeout(()=>setUser(session),0)});
  const {data}=await sb.auth.getSession();await setUser(data.session);
}
function go(t){S.tab=t;S.open=null;S.cat="All";S.q="";render();window.scrollTo({top:0})}
function render(){
  const allTabs=isAdmin()?[...TABS,["users","Users & Roles"]]:TABS;
  if(!isAdmin()&&S.tab==="users")S.tab="home";
  $("tabs").innerHTML=allTabs.map(([k,l])=>`<button data-tab="${k}" class="${S.tab===k?'active':''}">${l}</button>`).join("");
  const a=ADD[S.tab],show=a&&canAddTab(S.tab);$("addBtn").style.display=show?"":"none";if(a)$("addBtn").textContent=a[0];
  $("who").innerHTML=U?`<span>${esc(U.name)}</span>${isAdmin()?'<span class="role">admin</span>':getMods(U).length?`<span class="role">${esc(getMods(U).join(", "))}</span>`:''}<button class="btn ghost sm" data-logout>Log out</button>`:`<button class="btn ghost sm" data-auth="in">Log in</button><button class="btn sm" data-auth="up">Join</button>`;
  ({home:vHome,about:vAbout,discuss:vDiscuss,research:vResearch,tasks:vTasks,meetings:vMeetings,users:vUsers})[S.tab]();
}

/* ---------- 5) Views ---------- */
const upcoming=()=>D.meetings.filter(m=>m.date>=today());
function vHome(){
  const m=upcoming()[0],t=D.topics.slice(0,3);
  $("view").innerHTML=`<div class="grid" style="margin-bottom:22px">
    <div class="card"><div class="stat">${D.people.length}</div>Members</div>
    <div class="card"><div class="stat">${D.topics.length}</div>Discussion topics</div>
    <div class="card"><div class="stat">${D.research.length}</div>Research papers</div>
    <div class="card"><div class="stat">${upcoming().length}</div>Upcoming meetings</div></div>
  <div class="about"><div><h2 class="sec">Latest discussions</h2>
  ${t.map(p=>`<div class="card post" data-open="${p.id}"><img class="avatar" src="${av(p.author_id)}" alt=""><div><h3>${esc(p.title)}</h3><div class="meta"><span class="tag">${esc(p.cat)}</span><span>${esc(p.author_name)}</span><span>${ago(p.created_at)}</span></div></div></div>`).join("")||`<div class="card empty">No topics yet. Be the first to post.</div>`}
  </div><div><h2 class="sec">Next meeting</h2>
  ${m?`<div class="card"><h3>${esc(m.title)}</h3><div class="meta"><span>📅 ${fmt(m.date)} · ${esc(m.time)}</span><span>📍 ${esc(m.place)}</span></div><p class="excerpt">${esc(m.agenda)}</p><button class="btn alt sm" data-tab="meetings">View meetings</button></div>`:`<div class="card empty">No meetings scheduled.</div>`}
  <h2 class="sec" style="margin-top:18px">Our mission</h2><div class="card">${esc(CFG.mission)}</div></div></div>`;
}
function vAbout(){
  $("view").innerHTML=`<h2 class="sec">About the forum</h2><div class="about"><div>
  <div class="card" style="margin-bottom:14px"><h3>Mission</h3><p>${esc(CFG.mission)}</p></div>
  <div class="card" style="margin-bottom:14px"><h3>Vision</h3><p>${esc(CFG.vision)}</p></div>
  <div class="card"><h3>Objectives</h3><ul>${CFG.objectives.map(o=>`<li>${esc(o)}</li>`).join("")}</ul></div></div>
  <div><img src="${CFG.aboutImg}" alt="" style="border-radius:var(--r);width:100%;object-fit:cover"></div></div>`;
}
function vDiscuss(){
  if(S.open)return vThread();
  const L=D.topics.filter(p=>(S.cat==="All"||p.cat===S.cat)&&(p.title+p.body).toLowerCase().includes(S.q.toLowerCase()));
  $("view").innerHTML=`<h2 class="sec">Political discussions</h2><div class="toolbar"><div class="chips">${["All",...CFG.cats].map(c=>`<button data-cat="${esc(c)}" class="${S.cat===c?'active':''}">${esc(c)}</button>`).join("")}</div>
  <input id="q" type="search" placeholder="Search topics..." value="${esc(S.q)}" aria-label="Search"></div>`+
  (L.length?L.map(p=>`<article class="card post" data-open="${p.id}"><img class="avatar" src="${av(p.author_id)}" alt="">
  <div><h3>${esc(p.title)}</h3><div class="meta"><span class="tag">${esc(p.cat)}</span><span>${esc(p.author_name)}</span><span>${ago(p.created_at)}</span></div>
  <p class="excerpt">${esc(p.body.slice(0,150))}${p.body.length>150?"…":""}</p>
  ${p.img?`<img src="${esc(p.img)}" alt="" loading="lazy" style="border-radius:10px;max-height:200px;width:100%;object-fit:cover">`:""}
  <div class="actions"><button class="link ${MY.likes.has(p.id)?'liked':''}" data-like="${p.id}">♥ ${cnt(p.likes)}</button><span>💬 ${cnt(p.replies)} replies</span>${canManage(p)?`<button class="link" data-edit="topic:${p.id}">✏️ Edit</button>`:""}</div></div></article>`).join(""):`<div class="empty">No topics found. Start one!</div>`);
  $("q").oninput=e=>{S.q=e.target.value;vDiscuss();const n=$("q");n.focus();n.setSelectionRange(S.q.length,S.q.length)};
}
function vThread(){
  const p=D.topics.find(x=>x.id===S.open);if(!p){S.open=null;return vDiscuss()}
  const canDel=canManage(p);
  $("view").innerHTML=`<button class="btn ghost" data-back>← Back</button><article class="thread" style="margin-top:12px">
  <div class="meta"><span class="tag">${esc(p.cat)}</span><span>${esc(p.author_name)}</span><span>${ago(p.created_at)}</span></div>
  <h1 style="margin:8px 0">${esc(p.title)}</h1>
  ${p.img?`<img src="${esc(p.img)}" alt="" style="border-radius:10px;max-height:380px;width:100%;object-fit:cover">`:""}
  <p style="white-space:pre-wrap;margin:12px 0">${esc(p.body)}</p>
  <div class="actions"><button class="link ${MY.likes.has(p.id)?'liked':''}" data-like="${p.id}">♥ ${cnt(p.likes)}</button>${canDel?`<button class="link" data-edit="topic:${p.id}">✏️ Edit</button><button class="link" data-del="topics:${p.id}">🗑 Delete</button>`:""}</div>
  <div style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px"><h3 style="margin-bottom:10px">${S.replies.length} replies</h3>
  ${S.replies.map(r=>`<div class="reply"><img class="avatar" src="${av(r.author_id)}" alt=""><div class="bubble"><div class="meta"><b>${esc(r.author_name)}</b><span>${ago(r.created_at)}</span>${canManage(r)?`<button class="link" style="background:none;color:var(--muted)" data-del="replies:${r.id}">🗑</button>`:""}</div><p style="white-space:pre-wrap">${esc(r.body)}</p></div></div>`).join("")}
  ${U?`<div style="display:grid;gap:8px;margin-top:10px"><textarea id="rText" placeholder="Share your view respectfully..."></textarea><button class="btn alt" data-reply="${p.id}" style="justify-self:end">Post reply</button></div>`:`<p class="excerpt"><button class="btn alt sm" data-auth="in">Log in</button> to join the discussion.</p>`}
  </div></article>`;
}
function vResearch(){
  $("view").innerHTML=`<h2 class="sec">Research library</h2>`+(D.research.length?`<div class="grid">${D.research.map(r=>{const mgr=canManageModuleItem(r,"research");return`<article class="card">
  ${r.img?`<img class="cover" src="${esc(r.img)}" alt="" loading="lazy">`:""}<span class="tag">${esc(r.tag)}</span><h3 style="margin-top:6px">${esc(r.title)}</h3>
  <div class="meta"><span>${esc(r.author_name)}</span><span>${ago(r.created_at)}</span></div><p class="excerpt">${esc(r.summary)}</p>
  <div class="actions">${r.link?`<a class="btn alt sm" style="color:#fff;text-decoration:none" href="${esc(r.link)}" target="_blank" rel="noopener">Read paper</a>`:""}${mgr?`<button class="link" data-edit="research:${r.id}">✏️ Edit</button><button class="link" data-del="research:${r.id}">🗑</button>`:""}</div></article>`}).join("")}</div>`:`<div class="empty">No research yet.</div>`);
}
function vTasks(){
  if(!U)return $("view").innerHTML=`<h2 class="sec">Tasks &amp; submissions</h2><div class="card empty">Members only. <button class="btn alt sm" data-auth="in">Log in</button> to see tasks.</div>`;
  const st=["Open","In progress","Submitted"];
  $("view").innerHTML=`<h2 class="sec">Tasks &amp; submissions</h2><div class="cols">${st.map(s=>`<div class="col"><h3>${s} (${D.tasks.filter(t=>t.status===s).length})</h3>
  ${D.tasks.filter(t=>t.status===s).map(t=>{const mine=isAdmin()||hasMod("tasks")||t.assignee_id===U.id;return`<div class="card"><h3>${esc(t.title)}</h3>
  <div class="meta"><span>👤 ${esc(t.assignee_name||"Unassigned")}</span><span class="tag ${t.status!=="Submitted"&&t.due<today()?'warn':''}">Due ${fmt(t.due)}</span></div>
  ${t.descr?`<p class="excerpt">${esc(t.descr)}</p>`:""}${t.sub?`<p class="excerpt"><b>Submission:</b> ${link(t.sub)}</p>`:""}
  <div class="actions">${mine&&t.status==="Open"?`<button class="btn sm alt" data-start="${t.id}">Start</button>`:""}
  ${mine&&t.status!=="Submitted"?`<button class="btn sm" data-submit="${t.id}">Submit work</button>`:""}
  ${isAdmin()||hasMod("tasks")?`<button class="link" data-edit="task:${t.id}">✏️ Edit</button><button class="link" data-del="tasks:${t.id}">🗑</button>`:""}</div></div>`}).join("")||`<div class="empty">Nothing here</div>`}</div>`).join("")}</div>`;
}
function vMeetings(){
  const up=upcoming(),past=D.meetings.filter(m=>m.date<today()).reverse();
  const mgr=hasMod("meetings");
  const card=(m,p)=>`<div class="card"><h3>${esc(m.title)}</h3><div class="meta"><span>📅 ${fmt(m.date)} · ${esc(m.time)}</span><span>📍 ${esc(m.place)}</span></div>
  <p class="excerpt"><b>Agenda:</b> ${esc(m.agenda)}</p><div class="actions">
  ${p?"":`<button class="btn sm ${MY.rsvps.has(m.id)?'ghost':'alt'}" data-rsvp="${m.id}">${MY.rsvps.has(m.id)?"✓ You're going":"I'll attend"}</button>`}
  <span>👥 ${cnt(m.rsvps)} attending</span>${mgr?`<button class="link" data-edit="meeting:${m.id}">✏️ Edit</button><button class="link" data-del="meetings:${m.id}">🗑</button>`:""}</div></div>`;
  $("view").innerHTML=`<h2 class="sec">Upcoming meetings</h2><div class="grid">${up.map(m=>card(m)).join("")||`<div class="empty">No upcoming meetings.</div>`}</div>
  ${past.length?`<h2 class="sec" style="margin-top:24px">Past meetings</h2><div class="grid">${past.map(m=>card(m,1)).join("")}</div>`:""}`;
}
function vUsers(){
  if(!isAdmin())return go("home");
  $("view").innerHTML=`<div class="toolbar"><h2 class="sec" style="margin:0">Users &amp; Module Permissions</h2><button class="btn alt sm" data-create-user>+ Create user</button></div>
  <p class="excerpt" style="margin-bottom:14px">Samee akoon cusub ama u xulo qayb (module) gaar ah xubnaha jira si ay wax ugu soo geliyaan oo u maamulaan.</p>
  <div class="grid">${D.people.map(person=>{
    const role=person.role||"member";
    const mods=getMods(person);
    return`<article class="card">
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px">
        <img class="avatar" src="${av(person.id)}" alt="">
        <div>
          <h3 style="margin:0">${esc(person.name||"Unnamed member")}</h3>
          <div class="meta"><span class="tag ${role==='admin'?'warn':''}">${esc(role)}</span><span>${role==='admin'?'All modules':mods.length?esc(mods.join(", ")):'No extra modules'}</span></div>
        </div>
      </div>
      <div class="actions">
        <button class="btn alt sm" data-perm="${esc(person.id)}">Manage permissions</button>
      </div>
    </article>`;
  }).join("")||`<div class="empty">No users found.</div>`}</div>`;
}

/* ---------- 6) Forms (modal) ---------- */
const F={
 topic:{t:"New topic",et:"Edit topic",f:[["title","Title"],["cat","Category","select",CFG.cats],["body","Your argument or question","textarea"],["img","Image URL (optional)"]]},
 research:{t:"Add research",et:"Edit research",f:[["title","Title"],["tag","Topic","select",CFG.cats],["summary","Summary","textarea"],["link","Link to paper (optional)"],["img","Cover image URL (optional)"]]},
 task:{t:"New task",et:"Edit task",f:[["title","Task"],["descr","Details","textarea"],["assignee_id","Assign to","select","people"],["due","Due date","date"]]},
 meeting:{t:"Schedule meeting",et:"Edit meeting",f:[["title","Meeting title"],["date","Date","date"],["time","Time","time"],["place","Place or online link"],["agenda","Agenda","textarea"]]},
 submit:{t:"Submit your work",f:[["sub","Link or short note","textarea"]]}
};
let FT=null,FID=null;
function openModal(html){$("form").innerHTML=html;$("modal").classList.add("open");const i=$("form").querySelector("input,textarea,select");if(i)i.focus()}
function getItemForEdit(type,id){
  if(type==="topic")return D.topics.find(x=>String(x.id)===String(id));
  if(type==="research")return D.research.find(x=>String(x.id)===String(id));
  if(type==="task")return D.tasks.find(x=>String(x.id)===String(id));
  if(type==="meeting")return D.meetings.find(x=>String(x.id)===String(id));
  return null;
}
function openForm(type,id){
  if(!U)return openAuth("in");
  FT=type;FID=id??null;const d=F[type];
  const existing=FID!==null?getItemForEdit(type,FID):null;
  const heading=existing&&d.et?d.et:d.t;
  const opts=o=>(o==="people"?D.people.map(p=>[p.id,p.name]):o.map(x=>[x,x])).map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join("");
  openModal(`<h2>${heading}</h2>`+d.f.map(([k,l,t,o])=>`<label for="f_${k}">${l}</label>`+(t==="textarea"?`<textarea id="f_${k}"></textarea>`:t==="select"?`<select id="f_${k}">${opts(o)}</select>`:`<input id="f_${k}" type="${t||'text'}">`)).join("")+
  `<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn alt">Save</button></div>`);
  if(existing){
    d.f.forEach(([k])=>{
      const el=$("f_"+k);
      if(el&&existing[k]!==undefined&&existing[k]!==null)el.value=String(existing[k]);
    });
  }
}
function openAuth(mode){
  FT="auth";const up=mode==="up";$("form").dataset.mode=mode;
  openModal(`<h2>${up?"Join the forum":"Log in"}</h2>${up?`<label for="a_name">Full name</label><input id="a_name" autocomplete="name">`:""}
  <label for="a_email">Email</label><input id="a_email" type="email" autocomplete="email"><label for="a_pass">Password</label><input id="a_pass" type="password" minlength="6" autocomplete="${up?'new-password':'current-password'}">
  <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;margin-top:8px"><button type="button" class="btn ghost sm" data-auth="${up?'in':'up'}">${up?"I have an account":"Create account"}</button><button class="btn alt">${up?"Join":"Log in"}</button></div>`);
}
function openCreateUserModal(){
  if(!isAdmin())return toast("Admin access required.");
  FT="create_user";FID=null;
  openModal(`<h2>Create New User</h2>
    <label for="cu_name">Full name</label><input id="cu_name" required>
    <label for="cu_email">Email</label><input id="cu_email" type="email" required>
    <label for="cu_pass">Temporary password (min 6 chars)</label><input id="cu_pass" type="password" minlength="6" required>
    <label for="cu_role">Role</label>
    <select id="cu_role">
      <option value="member">member</option>
      <option value="admin">admin</option>
    </select>
    <div style="margin-top:6px">
      <label>Allowed modules (for member — or pick one module)</label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">
        ${MODULES.map(([k,l])=>`<label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" class="cu_mod" value="${esc(k)}" style="width:auto"> ${esc(l)} (${esc(k)})</label>`).join("")}
      </div>
    </div>
    <p class="excerpt" style="font-size:.82rem">Fii gaar ah: haddii Supabase uu leeyahay email confirmation, isticmaalaha cusub ayaa xaqiijinaya email-kiisa, kadibna wuxuu toos u helayaa role-ka iyo module-yada aad u xushay.</p>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn alt">Create user</button></div>`);
}
function openPermissionsModal(userId){
  if(!isAdmin())return toast("Admin access required.");
  const person=D.people.find(x=>String(x.id)===String(userId));
  if(!person)return toast("User not found.");
  FT="permissions";FID=person.id;
  const role=person.role||"member";
  const mods=getMods(person);
  openModal(`<h2>Permissions: ${esc(person.name||"User")}</h2>
    <label for="pm_role">Role</label>
    <select id="pm_role">
      <option value="member" ${role==="member"?"selected":""}>member</option>
      <option value="admin" ${role==="admin"?"selected":""}>admin (full access)</option>
    </select>
    <div style="margin-top:6px">
      <label>Allowed modules (qofku wuxuu ku soo darin/maamuli karaa qaybaha la calaamadeeyo)</label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">
        ${MODULES.map(([k,l])=>`<label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" class="pm_mod" value="${esc(k)}" ${mods.includes(k)?"checked":""} style="width:auto"> ${esc(l)} (${esc(k)})</label>`).join("")}
      </div>
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn alt">Save permissions</button></div>`);
}

$("form").onsubmit=async e=>{
  e.preventDefault();const btn=e.submitter;if(btn)btn.disabled=true;
  try{
    if(FT==="auth"){
      const email=$("a_email").value.trim(),password=$("a_pass").value,up=$("form").dataset.mode==="up";
      const r=up?await sb.auth.signUp({email,password,options:{data:{name:$("a_name").value.trim()}}}):await sb.auth.signInWithPassword({email,password});
      if(r.error)return toast(r.error.message);
      $("modal").classList.remove("open");
      return toast(up&&!r.data.session?"Check your email to confirm your account.":"Welcome!");
    }
    if(FT==="create_user"){
      if(!isAdmin())return toast("Admin access required.");
      const name=$("cu_name").value.trim();
      const email=$("cu_email").value.trim();
      const password=$("cu_pass").value;
      const role=$("cu_role").value;
      const allowed_modules=role==="admin"?MODULES.map(([k])=>k):[...document.querySelectorAll(".cu_mod:checked")].map(x=>x.value);
      if(!name||!email||password.length<6)return toast("Fadlan buuxi magaca, email-ka, iyo password ugu yaraan 6 xaraf ah.");
      const adminSession=await sb.auth.getSession();
      const prevSession=adminSession.data.session;
      const signUpRes=await sb.auth.signUp({
        email,
        password,
        options:{data:{name,role,allowed_modules}}
      });
      if(signUpRes.error)return toast(signUpRes.error.message);
      const newUserId=signUpRes.data&&signUpRes.data.user&&signUpRes.data.user.id;
      if(newUserId){
        await sb.from("profiles").upsert({id:newUserId,name,role,allowed_modules},{onConflict:"id"});
      }
      if(prevSession&&prevSession.access_token&&prevSession.refresh_token){
        await sb.auth.setSession({access_token:prevSession.access_token,refresh_token:prevSession.refresh_token});
      }
      $("modal").classList.remove("open");
      await load();render();
      return toast("User waa la abuuray oo permissions-kiisii waa la dejiyay.");
    }
    if(FT==="permissions"){
      if(!isAdmin())return toast("Admin access required.");
      const role=$("pm_role").value;
      const allowed_modules=role==="admin"?MODULES.map(([k])=>k):[...document.querySelectorAll(".pm_mod:checked")].map(x=>x.value);
      const r=await sb.from("profiles").update({role,allowed_modules}).eq("id",FID);
      if(r.error)return toast(r.error.message);
      $("modal").classList.remove("open");
      await load();render();
      return toast("Permissions updated");
    }
    const v={};F[FT].f.forEach(([k])=>v[k]=$("f_"+k).value.trim());
    if(!v[F[FT].f[0][0]])return toast("Please fill in the required fields.");
    let r;
    if(FT==="topic"){
      const payload={...v,img:v.img||null};
      r=FID!==null?await sb.from("topics").update(payload).eq("id",FID):await sb.from("topics").insert({...payload,author_name:U.name});
    }
    if(FT==="research"){
      const payload={...v,img:v.img||null,link:v.link||null};
      r=FID!==null?await sb.from("research").update(payload).eq("id",FID):await sb.from("research").insert({...payload,author_name:U.name});
    }
    if(FT==="task"){
      const p=D.people.find(x=>x.id===v.assignee_id);
      const payload={title:v.title,descr:v.descr,assignee_id:v.assignee_id||null,assignee_name:p?p.name:null,due:v.due||null};
      r=FID!==null?await sb.from("tasks").update(payload).eq("id",FID):await sb.from("tasks").insert(payload);
    }
    if(FT==="meeting"){
      r=FID!==null?await sb.from("meetings").update(v).eq("id",FID):await sb.from("meetings").insert(v);
    }
    if(FT==="submit")r=await sb.from("tasks").update({sub:v.sub,status:"Submitted"}).eq("id",FID);
    if(r.error)return toast(r.error.message);
    $("modal").classList.remove("open");await load();render();toast("Saved");
  }finally{if(btn)btn.disabled=false}
};

/* ---------- 7) Events ---------- */
async function act(p){const r=await p;if(r.error)toast(r.error.message);await load();render()}
document.addEventListener("click",async e=>{
  const t=e.target,c=s=>t.closest(s);let x;
  if(x=c("[data-tab]"))return go(x.dataset.tab);
  if(c("#addBtn"))return openForm(ADD[S.tab][1]);
  if(c("[data-create-user]"))return openCreateUserModal();
  if(x=c("[data-perm]"))return openPermissionsModal(x.dataset.perm);
  if(x=c("[data-auth]"))return openAuth(x.dataset.auth);
  if(c("[data-logout]")){
    try{await sb.auth.signOut({scope:"global"})}catch(_){}
    try{Object.keys(localStorage).filter(k=>k.startsWith("sb-")).forEach(k=>localStorage.removeItem(k));sessionStorage.clear()}catch(_){}
    U=null;MY={likes:new Set(),rsvps:new Set()};D.tasks=[];
    S={tab:"home",cat:"All",q:"",open:null,replies:[]};
    $("modal").classList.remove("open");
    await load();render();window.scrollTo({top:0});return toast("You have been logged out.")}
  if(c("[data-close]")||t===$("modal"))return $("modal").classList.remove("open");
  if(x=c("[data-cat]")){S.cat=x.dataset.cat;return render()}
  if(x=c("[data-like]")){e.stopPropagation();if(!U)return openAuth("in");const id=+x.dataset.like;
    return act(MY.likes.has(id)?sb.from("likes").delete().eq("topic_id",id).eq("user_id",U.id):sb.from("likes").insert({topic_id:id}))}
  if(x=c("[data-edit]")){e.stopPropagation();const[type,id]=x.dataset.edit.split(":");return openForm(type,id)}
  if(x=c("[data-del]")){if(!confirm("Delete this item?"))return;const[k,id]=x.dataset.del.split(":");if(k==="topics")S.open=null;return act(sb.from(k).delete().eq("id",id))}
  if(c("[data-back]")){S.open=null;return render()}
  if(x=c("[data-reply]")){const tx=$("rText").value.trim();if(!tx)return $("rText").focus();
    return act(sb.from("replies").insert({topic_id:+x.dataset.reply,body:tx,author_name:U.name}))}
  if(x=c("[data-start]"))return act(sb.from("tasks").update({status:"In progress"}).eq("id",x.dataset.start));
  if(x=c("[data-submit]"))return openForm("submit",+x.dataset.submit);
  if(x=c("[data-rsvp]")){if(!U)return openAuth("in");const id=+x.dataset.rsvp;
    return act(MY.rsvps.has(id)?sb.from("rsvps").delete().eq("meeting_id",id).eq("user_id",U.id):sb.from("rsvps").insert({meeting_id:id}))}
  if(x=c("[data-open]")){S.tab="discuss";S.open=+x.dataset.open;await load();render();window.scrollTo({top:0})}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("modal").classList.remove("open")});
init();

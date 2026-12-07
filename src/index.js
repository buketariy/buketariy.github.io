const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type":"application/json; charset=utf-8", "cache-control":"no-store", "x-content-type-options":"nosniff" } });
const text = (value, max = 500) => typeof value === "string" ? value.trim().slice(0,max) : "";
function parseFlowerRequests(comment) {
 const flowerTypes=[
  ["роз","Роза","f"],["тюльпан","Тюльпан","m"],["пион","Пион","m"],
  ["хризантем","Хризантема","f"],["гербер","Гербера","f"],["эустом","Эустома","f"],
  ["гвоздик","Гвоздика","f"],["лили","Лилия","f"],["гортенз","Гортензия","f"],
  ["орхиде","Орхидея","f"],["альстромери","Альстромерия","f"],["гипсофил","Гипсофила","f"],
  ["ромашк","Ромашка","f"],["ранункулюс","Ранункулюс","m"],["маттиол","Маттиола","f"],
  ["анемон","Анемона","f"],["ирис","Ирис","m"],["калла","Калла","f"],["фрез","Фрезия","f"]
 ];
 const colorTypes=[
  ["красн","красный","красная"],["бел","белый","белая"],["розов","розовый","розовая"],
  ["желт","жёлтый","жёлтая"],["оранжев","оранжевый","оранжевая"],["бордов","бордовый","бордовая"],
  ["сиренев","сиреневый","сиреневая"],["фиолетов","фиолетовый","фиолетовая"],
  ["персиков","персиковый","персиковая"],["кремов","кремовый","кремовая"],
  ["син","синий","синяя"],["голуб","голубой","голубая"]
 ];
 const words=Array.from(String(comment||"").matchAll(/[0-9]+|[а-яё]+/giu));
 const items=[],ranges=[];
 const flowerFor=w=>flowerTypes.find(x=>String(w||"").toLocaleLowerCase("ru-RU").startsWith(x[0]));
 const colorFor=w=>colorTypes.find(x=>String(w||"").toLocaleLowerCase("ru-RU").startsWith(x[0]));
 const units=new Set(["шт","штук","штуки","стебель","стебля","стеблей"]);
 for(let i=0;i<words.length;i++){
  if(!/^[0-9]+$/.test(words[i][0]))continue;
  const quantity=Number(words[i][0]);
  if(!Number.isInteger(quantity)||quantity<1||quantity>1000)continue;
  let j=i+1;if(words[j]&&units.has(words[j][0]))j++;
  if(!words[j])continue;
  let color=colorFor(words[j][0]),flower=null,flowerToken=null;
  if(color){
   j++;if(words[j]){flower=flowerFor(words[j][0]);flowerToken=words[j];}
  }else{
   flower=flowerFor(words[j][0]);flowerToken=words[j];
   if(flower&&words[j+1])color=colorFor(words[j+1][0]);
  }
  if(!flower)continue;
  const name=flower[1]+(color?" "+(flower[2]==="m"?color[1]:color[2]):"");
  const existing=items.find(x=>x.productName===name);
  if(existing)existing.quantity+=quantity;else items.push({productName:name,quantity});
  const first=words[i];
  const colorAfterFlower=flowerToken&&words[j+1]&&colorFor(words[j+1][0]);
  const endWord=colorAfterFlower?words[j+1]:(flowerToken||words[j]);
  ranges.push([first.index,endWord.index+endWord[0].length]);
 }
 for(let i=0;i<words.length;i++){
  const flower=flowerFor(words[i][0]);
  if(!flower||ranges.some(([a,b])=>words[i].index>=a&&words[i].index<b))continue;
  let colorIndex=null;
  for(const candidate of [i+1,i-1,i+2,i-2]){
   if(candidate>=0&&words[candidate]&&colorFor(words[candidate][0])){colorIndex=candidate;break;}
  }
  let quantityIndex=null;
  const candidates=colorIndex===null?[i+1,i-1]:(Math.abs(colorIndex-i)===2?[i+1,i-1]:(colorIndex>i?[colorIndex+1,i-1]:[i+1,i-2]));
  quantityIndex=candidates.find(index=>index>=0&&words[index]&&/^[0-9]+$/.test(words[index][0]));
  if(quantityIndex===undefined)continue;
  const quantity=Number(words[quantityIndex][0]);
  if(!Number.isInteger(quantity)||quantity<1||quantity>1000)continue;
  const color=colorIndex===null?null:colorFor(words[colorIndex][0]);
  const name=flower[1]+(color?" "+(flower[2]==="m"?color[1]:color[2]):"");
  const existing=items.find(x=>x.productName===name);
  if(existing)existing.quantity+=quantity;else items.push({productName:name,quantity});
  const firstIndex=Math.min(i,quantityIndex,colorIndex===null?i:colorIndex);
  const lastIndex=Math.max(i,quantityIndex,colorIndex===null?i:colorIndex);
  ranges.push([words[firstIndex].index,words[lastIndex].index+words[lastIndex][0].length]);
 }
 const chars=String(comment||"").split("");
 for(const [a,b] of ranges)for(let k=a;k<b&&k<chars.length;k++)chars[k]=" ";
 const rest=chars.join("");
 const meaningful=rest.toLowerCase().match(/[а-яё]+/giu)||[];
 const safeWords=new Set(["и","или","а","но","с","со","в","во","на","к","ко","для","по","из","без","пожалуйста","прошу","нужно","нужны","хочу","заказать","сделать","собрать","доставить","доставка","привезти","после","до","часам","час","утром","днём","днем","вечером","сегодня","завтра","послезавтра","дате","дата","время","адрес","подъезд","этаж","квартира","дом","улица","телефон","получатель","открытка","текст","подпись","спасибо","если","можно","желательно","будет","будьте","добрый","день","любимой","любимому","любимая","любимый","маме","мамы","маму","мама","жене","жены","жену","девушке","девушки","подруге","подруги","сестре","сестры","дочери","дочь","бабушке","бабушки","коллеге","коллеги","другу","друга","папе","папы","папу","мужу","мужа","муж","сыну","сына","брату","брата","праздник","праздником","рождения","юбилей","свадьба","сюрприз","поздравление","поздравить","романтичный","романтический","букет","букета","букетик","композиция","композиции","цветы","цветок","каталог","вариант","микс","состав","оформление","упаковка","лента","срочно","недорого","пышный","нежный","красивый","пожалуйста"]);
 const hasUnclassifiedWords=meaningful.some(word=>!safeWords.has(word));
 const needsReview=hasUnclassifiedWords;
 return {items,needsReview};
}

async function notifyTelegramOrder(env, order) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    console.error("Telegram notification skipped: missing configuration", {
      tokenConfigured: Boolean(env.TELEGRAM_BOT_TOKEN),
      chatIdConfigured: Boolean(env.TELEGRAM_CHAT_ID)
    });
    return false;
  }
  const itemLines = order.items.length
    ? order.items.map((item) => `• ${item.productName} × ${item.quantity} — ${item.priceConfirmed === false ? "цена уточняется" : item.lineTotal.toLocaleString("ru-RU") + " ₽"}`).join("\n")
    : order.orderDescription;
  const lines = [
    "🌷 НОВЫЙ ЗАКАЗ «БУКЕТАРИЙ»",
    "",
    `Номер: ${order.publicId}`,
    `Клиент: ${order.customerName}`,
    `Телефон: ${order.customerPhone}`,
    order.recipientPhone ? `Телефон получателя: ${order.recipientPhone}` : "",
    "",
    "Состав заказа:",
    itemLines,
    order.items.length && order.orderDescription ? "Исходный текст заказа: " + order.orderDescription : "",
    order.hasUnpricedItems ? `Предварительная сумма: ${order.totalAmount.toLocaleString("ru-RU")} ₽. Индивидуальные позиции требуют подтверждения цены.` : `Итого: ${order.totalAmount.toLocaleString("ru-RU")} ₽`,
    "",
    `Доставка: ${order.deliveryAddress}`,
    `Дата: ${order.deliveryDate}`,
    order.deliveryTime ? `Время: ${order.deliveryTime}` : "",
    order.customerComment ? `Комментарий: ${order.customerComment}` : "",
    "Канал связи: клиент выберет после оформления заявки",
    "",
    "Заявка сохранена в админ-панели."
  ].filter(Boolean);
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: lines.join("\n"), disable_web_page_preview: true })
    });
    let result = null;
    try { result = await response.json(); } catch {}
    if (!response.ok || !result?.ok) {
      console.error("Telegram API rejected order notification", {
        httpStatus: response.status,
        errorCode: result?.error_code ?? null,
        description: result?.description ?? "No Telegram error description"
      });
      return false;
    }
    console.log("Telegram order notification sent successfully");
    return true;
  } catch (error) {
    console.error("Telegram notification request failed", {
      message: String(error?.message || error).slice(0, 300)
    });
    return false;
  }
}
const CATALOG_PRICES = {
  "Красные розы и розовая гортензия|M":6270,"Красные розы и розовая гортензия|L":8830,
  "Розовые розы и гортензия|M":4920,"Розовые розы и гортензия|L":6270,
  "Красные розы и белая гортензия|M":6270,"Красные розы и белая гортензия|L":8830,
  "Красные розы с гипсофилой|15 шт":3850,"Красные розы с гипсофилой|25 шт":5350,
  "Розы и бордовые хризантемы|M":4920,"Розы и бордовые хризантемы|L":6390,
  "Алые розы и гортензия|M":5380,"Алые розы и гортензия|L":8830
};
function validInteger(value,min=0,max=100000000){return Number.isSafeInteger(value)&&value>=min&&value<=max;}
async function publicOrderIdForKey(key){
 if(!key)return "BK-"+crypto.randomUUID().replaceAll("-","").slice(0,10).toUpperCase();
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key));
 const hex=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("").slice(0,24).toUpperCase();
 return "BK-"+hex;
}
const SESSION_TTL_SECONDS=8*60*60;
function base64url(bytes){let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
function fromBase64url(value){const normalized=value.replace(/-/g,"+").replace(/_/g,"/");const binary=atob(normalized+"=".repeat((4-normalized.length%4)%4));return Uint8Array.from(binary,char=>char.charCodeAt(0));}
async function signSession(payload,secret){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));return base64url(new Uint8Array(sig));}
async function hashPassword(password,saltBytes){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:saltBytes,iterations:100000,hash:"SHA-256"},key,256);return new Uint8Array(bits);}
async function makePasswordHash(password){const salt=crypto.getRandomValues(new Uint8Array(16));const hash=await hashPassword(password,salt);return base64url(salt)+"."+base64url(hash);}
async function verifyPassword(password,stored){try{const parts=stored.split(".");if(parts.length!==2)return false;const hash=await hashPassword(password,fromBase64url(parts[0]));return base64url(hash)===parts[1];}catch{return false;}}
function tomskDate(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tomsk",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p={};for(const x of parts)p[x.type]=x.value;return p.year+"-"+p.month+"-"+p.day;}
async function validAdminSession(request,env){if(!env.ADMIN_SESSION_SECRET)return null;const cookie=request.headers.get("Cookie")||"";const match=cookie.match(/(?:^|; )buketariy_admin=([^;]+)/);if(!match)return null;const parts=match[1].split(".");if(parts.length!==2)return null;try{const payload=new TextDecoder().decode(fromBase64url(parts[0]));const p=payload.split(":");const role=p[0],employeeId=p[1],expiry=Number(p[2]);if(!["owner","employee"].includes(role)||!Number.isSafeInteger(expiry)||expiry<Math.floor(Date.now()/1000))return null;const expected=await signSession(payload,env.ADMIN_SESSION_SECRET);if(expected!==parts[1])return null;if(role==="owner")return {role:"owner",employeeId:null,name:"Главный администратор",onDuty:false};if(!/^\d+$/.test(employeeId))return null;const employee=await env.DB.prepare("SELECT id,name,is_active,duty_date FROM employees WHERE id=?").bind(Number(employeeId)).first();if(!employee||!employee.is_active)return null;return {role:"staff",employeeId:Number(employee.id),name:employee.name,onDuty:employee.duty_date===tomskDate()};}catch{return null;}}
function sameOrigin(request,url){const origin=request.headers.get("Origin");return Boolean(origin)&&origin===url.origin;}
async function canAccessOrder(env,session,order){if(session.role==="owner")return true;if(session.onDuty)return true;return Number(order.assigned_employee_id)===session.employeeId;}
async function adminRoute(request,env,url){
 if(!env.DB)return json({ok:false,error:"Database binding is not configured"},503);
 if(url.pathname==="/api/admin/login"&&request.method==="POST"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  if(!env.ADMIN_PASSWORD||!env.ADMIN_SESSION_SECRET)return json({ok:false,error:"Не настроены секреты главного администратора"},503);
  const contentType=request.headers.get("Content-Type")||"";
  if(!contentType.toLowerCase().includes("application/json"))return json({ok:false,error:"Expected application/json"},415);
  const declaredLength=Number(request.headers.get("Content-Length")||0);
  if(declaredLength>8000)return json({ok:false,error:"Request too large"},413);
  const loginIp=request.headers.get("CF-Connecting-IP")||"unknown";
  const loginIpDigest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(loginIp));
  const loginIpHash=Array.from(new Uint8Array(loginIpDigest),byte=>byte.toString(16).padStart(2,"0")).join("");
  const loginWindow=Math.floor(Date.now()/900000);
  const loginLimit=await env.DB.prepare("INSERT INTO admin_login_rate_limits(ip_hash,window_15m,request_count) VALUES(?,?,1) ON CONFLICT(ip_hash,window_15m) DO UPDATE SET request_count=request_count+1 WHERE request_count<5").bind(loginIpHash,loginWindow).run();
  if(!loginLimit.meta?.changes)return json({ok:false,error:"Слишком много попыток входа. Подождите 15 минут."},429);
  await env.DB.prepare("DELETE FROM admin_login_rate_limits WHERE window_15m<?").bind(loginWindow-2).run();
  let rawBody;try{rawBody=await request.text();if(new TextEncoder().encode(rawBody).length>8000)return json({ok:false,error:"Request too large"},413);}catch{return json({ok:false,error:"Invalid request body"},400);}
  let body;try{body=JSON.parse(rawBody);}catch{return json({ok:false,error:"Invalid JSON"},400);}
  if(!body||typeof body!=="object"||Array.isArray(body))return json({ok:false,error:"Invalid login payload"},400);
  const username=text(body.username,50).toLowerCase(),password=text(body.password,300);let payload="";
  if(username){const employee=await env.DB.prepare("SELECT id,name,password_hash,is_active FROM employees WHERE username=? COLLATE NOCASE").bind(username).first();if(!employee||!employee.is_active||!(await verifyPassword(password,employee.password_hash)))return json({ok:false,error:"Неверный логин или пароль"},401);payload="employee:"+employee.id+":"+String(Math.floor(Date.now()/1000)+SESSION_TTL_SECONDS);}
  else{const a=new TextEncoder().encode(password),b=new TextEncoder().encode(env.ADMIN_PASSWORD);let mismatch=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)mismatch|=(a[i]||0)^(b[i]||0);if(mismatch!==0)return json({ok:false,error:"Неверный пароль главного администратора"},401);payload="owner::"+String(Math.floor(Date.now()/1000)+SESSION_TTL_SECONDS);}
  const sig=await signSession(payload,env.ADMIN_SESSION_SECRET),token=base64url(new TextEncoder().encode(payload))+"."+sig;
  return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","set-cookie":"buketariy_admin="+token+"; Path=/; Max-Age="+SESSION_TTL_SECONDS+"; HttpOnly; Secure; SameSite=Strict"}});
 }
 if(url.pathname==="/api/admin/logout"&&request.method==="POST"){if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","set-cookie":"buketariy_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict"}});}
 if(!["GET","HEAD","OPTIONS"].includes(request.method)&&!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);

 const session=await validAdminSession(request,env);if(!session)return json({ok:false,error:"Требуется вход администратора"},401);

 const role=session.role,today=tomskDate();
 const validCashDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+"T00:00:00Z"))&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
 if(url.pathname==="/api/admin/cashflow"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Денежный поток доступен только главному администратору"},403);
  const from=text(url.searchParams.get("from"),10),to=text(url.searchParams.get("to"),10);
  if((from&&!validCashDate(from))||(to&&!validCashDate(to)))return json({ok:false,error:"Некорректный период"},400);
  if(from&&to&&from>to)return json({ok:false,error:"Начало периода не может быть позже его окончания"},400);
  const clauses=[],params=[];
  if(from){clauses.push("t.transaction_date>=?");params.push(from);}
  if(to){clauses.push("t.transaction_date<=?");params.push(to);}
  const where=clauses.length?" WHERE "+clauses.join(" AND "):"";
  const rows=await env.DB.prepare("SELECT t.id,t.transaction_date,t.transaction_type,t.category,t.amount,t.payment_method,t.note,t.actor_name,o.public_id AS order_public_id FROM cash_transactions t LEFT JOIN orders o ON o.id=t.order_id"+where+" ORDER BY t.transaction_date DESC,t.id DESC LIMIT 300").bind(...params).all();
  const totals=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN transaction_type='income' THEN amount ELSE 0 END),0) AS income,COALESCE(SUM(CASE WHEN transaction_type='expense' THEN amount ELSE 0 END),0) AS expense,COUNT(*) AS transactions_count FROM cash_transactions t"+where).bind(...params).first();
  return json({ok:true,transactions:rows.results||[],totals:totals||{income:0,expense:0,transactions_count:0}});
 }
 if(url.pathname==="/api/admin/cashflow"&&request.method==="POST"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const transactionDate=text(body.transactionDate,10),transactionType=text(body.transactionType,20),category=text(body.category,80)||"other",amount=Number(body.amount),paymentMethod=text(body.paymentMethod,20)||"other",note=text(body.note,500),orderPublicId=text(body.orderPublicId,40);
  if(!validCashDate(transactionDate)||!["income","expense"].includes(transactionType)||!Number.isSafeInteger(amount)||amount<1||amount>100000000||!["cash","card","transfer","other"].includes(paymentMethod))return json({ok:false,error:"Проверьте дату, тип операции, сумму и способ оплаты"},400);
  let order=null;
  if(orderPublicId){order=await env.DB.prepare("SELECT id FROM orders WHERE public_id=?").bind(orderPublicId).first();if(!order)return json({ok:false,error:"Связанный заказ не найден"},404);}
  try{
   const statements=[env.DB.prepare("INSERT INTO cash_transactions(transaction_date,transaction_type,category,amount,order_id,payment_method,note,actor_role,actor_employee_id,actor_name) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(transactionDate,transactionType,category,amount,order?.id||null,paymentMethod,note,session.role,session.employeeId,session.name)];
   if(order)statements.push(env.DB.prepare("INSERT INTO order_events(order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES(?,?,?,?,?,?)").bind(order.id,"cash_transaction",((transactionType==="income"?"Поступление":"Выплата")+" "+amount+" ₽ · "+category),session.role,session.employeeId,session.name));
   const results=await env.DB.batch(statements);
   return json({ok:true,saved:true,id:results[0]?.meta?.last_row_id||null});
  }catch(error){console.error("Cash transaction save failed",{message:String(error?.message||error).slice(0,250)});return json({ok:false,error:"Не удалось сохранить денежную операцию"},500);}
 }
 const cashDeleteMatch=url.pathname.match(/^\/api\/admin\/cashflow\/(\d+)$/);
 if(cashDeleteMatch&&request.method==="DELETE"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  const id=Number(cashDeleteMatch[1]);if(!Number.isSafeInteger(id)||id<1)return json({ok:false,error:"Некорректная операция"},400);
  const transaction=await env.DB.prepare("SELECT id,order_id,transaction_type,amount,category FROM cash_transactions WHERE id=?").bind(id).first();
  if(!transaction)return json({ok:false,error:"Операция не найдена"},404);
  const statements=[env.DB.prepare("DELETE FROM cash_transactions WHERE id=?").bind(id)];
  if(transaction.order_id)statements.push(env.DB.prepare("INSERT INTO order_events(order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES(?,?,?,?,?,?)").bind(transaction.order_id,"cash_transaction_deleted","Удалена денежная операция: "+transaction.transaction_type+" "+transaction.amount+" ₽ · "+transaction.category,session.role,session.employeeId,session.name));
  await env.DB.batch(statements);
  return json({ok:true,deleted:true});
 }

 if(url.pathname==="/api/admin/system-check"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Проверка запуска доступна только главному администратору"},403);
  const requiredTables=["orders","order_items","order_events","employees","inventory_items","inventory_batches","inventory_movements","inventory_recipes","inventory_order_deductions","order_item_costs","order_direct_costs","cash_transactions","public_order_rate_limits","admin_login_rate_limits"];
  const tableRows=await env.DB.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all();
  const existing=new Map((tableRows.results||[]).map(row=>[row.name,String(row.sql||"").toLowerCase()]));
  const missingTables=requiredTables.filter(name=>!existing.has(name));
  const requiredColumns={orders:["order_description","recipient_phone","comment_parse_status","channel","public_id","updated_at"],order_items:["source","price_confirmed"],inventory_movements:["batch_id","actor_role","actor_employee_id","actor_name"],order_events:["actor_role","actor_employee_id","actor_name"],cash_transactions:["actor_role","actor_employee_id","actor_name","transaction_date","transaction_type","amount"]};
  const missingColumns=Object.entries(requiredColumns).flatMap(([table,columns])=>columns.filter(column=>existing.has(table)&&!new RegExp("\\b"+column+"\\b").test(existing.get(table))).map(column=>table+"."+column));
  const triggerRows=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all();
  const existingTriggers=new Set((triggerRows.results||[]).map(row=>row.name));
  const requiredTriggers=["trg_inventory_return_limit","trg_inventory_consume_guard","trg_inventory_consume_balance","trg_inventory_return_balance","trg_inventory_return_batch_guard"];
  const missingTriggers=requiredTriggers.filter(name=>!existingTriggers.has(name));
  const indexRows=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='index'").all();
  const existingIndexes=new Set((indexRows.results||[]).map(row=>row.name));
  const requiredIndexes=["idx_inventory_batches_item_fifo","idx_inventory_movements_item_date","idx_inventory_movements_order","idx_inventory_recipes_product","idx_cash_transactions_date","idx_cash_transactions_order","idx_public_order_rate_limits_window","idx_admin_login_rate_limits_window"];
  const missingIndexes=requiredIndexes.filter(name=>!existingIndexes.has(name));
  const secrets={adminPassword:Boolean(env.ADMIN_PASSWORD),sessionSecret:Boolean(env.ADMIN_SESSION_SECRET),telegramBotToken:Boolean(env.TELEGRAM_BOT_TOKEN),telegramChatId:Boolean(env.TELEGRAM_CHAT_ID),turnstileSecret:Boolean(env.TURNSTILE_SECRET_KEY)};
  return json({ok:true,requiredTables,missingTables,missingColumns,requiredTriggers,missingTriggers,requiredIndexes,missingIndexes,secrets,databaseReady:missingTables.length===0&&missingColumns.length===0&&missingTriggers.length===0&&missingIndexes.length===0,telegramReady:secrets.telegramBotToken&&secrets.telegramChatId,turnstileReady:secrets.turnstileSecret,publicOrderIntakeEnabled:env.PUBLIC_ORDER_INTAKE_ENABLED==="true",adminAuthReady:secrets.adminPassword&&secrets.sessionSecret});
 }
 if(url.pathname==="/api/admin/alerts"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Центр сигналов доступен только главному администратору"},403);
  const reviewOrders=await env.DB.prepare("SELECT public_id,customer_name,status,created_at,order_description FROM orders WHERE status NOT IN ('completed','cancelled') AND comment_parse_status='manual_review' ORDER BY created_at DESC LIMIT 50").all();
  const unpricedItems=await env.DB.prepare("SELECT o.public_id,o.customer_name,o.status,o.created_at,COUNT(*) AS items_count,GROUP_CONCAT(oi.product_name,', ') AS items FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.status NOT IN ('completed','cancelled') AND oi.price_confirmed=0 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 50").all();
  const missingRecipes=await env.DB.prepare("SELECT o.public_id,o.customer_name,o.status,oi.product_name FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.status NOT IN ('completed','cancelled') AND NOT EXISTS(SELECT 1 FROM inventory_recipes r WHERE lower(trim(r.product_name))=lower(trim(oi.product_name))) GROUP BY o.id,oi.product_name ORDER BY o.created_at DESC LIMIT 100").all();
  const staleOrders=await env.DB.prepare("SELECT public_id,customer_name,status,updated_at,delivery_date FROM orders WHERE status NOT IN ('completed','cancelled') AND updated_at<datetime('now','-24 hours') ORDER BY updated_at ASC LIMIT 50").all();
  const overdueDeliveries=await env.DB.prepare("SELECT public_id,customer_name,status,delivery_date,delivery_time,delivery_address FROM orders WHERE status NOT IN ('completed','cancelled') AND delivery_date<>'' AND date(delivery_date)<date('now','+7 hours') ORDER BY delivery_date ASC LIMIT 50").all();
  const lowStock=await env.DB.prepare("SELECT i.id,i.name,i.unit,i.min_stock,COALESCE(SUM(b.qty_remaining),0) AS stock_qty FROM inventory_items i LEFT JOIN inventory_batches b ON b.item_id=i.id WHERE i.is_active=1 GROUP BY i.id HAVING COALESCE(SUM(b.qty_remaining),0)<=i.min_stock ORDER BY (i.min_stock-COALESCE(SUM(b.qty_remaining),0)) DESC,i.name LIMIT 100").all();
  return json({ok:true,reviewOrders:reviewOrders.results||[],unpricedItems:unpricedItems.results||[],missingRecipes:missingRecipes.results||[],staleOrders:staleOrders.results||[],overdueDeliveries:overdueDeliveries.results||[],lowStock:lowStock.results||[]});
 }
 if(url.pathname==="/api/admin/telegram-test"&&request.method==="POST"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  if(role!=="owner")return json({ok:false,error:"Только главный администратор может проверять Telegram"},403);
  if(!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID)return json({ok:false,error:"Не найдены TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID в окружении Worker"},503);
  try{
   const response=await fetch("https://api.telegram.org/bot"+env.TELEGRAM_BOT_TOKEN+"/sendMessage",{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID,text:"✅ ТЕСТ СВЯЗИ «БУКЕТАРИЙ»\nБот успешно отправляет сообщения в эту группу."})
   });
   let result=null;try{result=await response.json();}catch{}
   if(!response.ok||!result?.ok){
    console.error("Telegram manual test failed",{httpStatus:response.status,errorCode:result?.error_code??null,description:result?.description??"No Telegram error description"});
    return json({ok:false,telegramHttpStatus:response.status,errorCode:result?.error_code??null,error:result?.description??"Telegram API rejected the message"},502);
   }
   console.log("Telegram manual test sent successfully");
   return json({ok:true,message:"Тестовое сообщение отправлено в Telegram"});
  }catch(error){
   console.error("Telegram manual test request failed",{message:String(error?.message||error).slice(0,300)});
   return json({ok:false,error:"Не удалось связаться с Telegram API"},502);
  }
 }
 if(url.pathname==="/api/admin/me"&&request.method==="GET")return json({ok:true,role,canDelete:role==="owner",employeeName:session.name,onDuty:session.onDuty});

 if(url.pathname==="/api/admin/analytics"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Аналитика доступна только главному администратору"},403);
  const from=text(url.searchParams.get("from"),10),to=text(url.searchParams.get("to"),10);
  if((from&&!/^\d{4}-\d{2}-\d{2}$/.test(from))||(to&&!/^\d{4}-\d{2}-\d{2}$/.test(to)))return json({ok:false,error:"Некорректный период"},400);
  if(from&&to&&from>to)return json({ok:false,error:"Начало периода не может быть позже его окончания"},400);
  const clauses=[],params=[];
  if(from){clauses.push("date(created_at)>=date(?)");params.push(from);}
  if(to){clauses.push("date(created_at)<=date(?)");params.push(to);}
  const where=clauses.length?" WHERE "+clauses.join(" AND "):"";
  const summary=await env.DB.prepare("SELECT COUNT(*) AS orders_count,SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed_count,SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled_count,SUM(CASE WHEN status='completed' THEN total_amount ELSE 0 END) AS revenue,AVG(CASE WHEN status='completed' THEN total_amount END) AS average_order FROM orders"+where).bind(...params).first();
  const statuses=await env.DB.prepare("SELECT status,COUNT(*) AS count FROM orders"+where+" GROUP BY status").bind(...params).all();
  const productWhere=clauses.length?" AND "+clauses.map(c=>c.replaceAll("created_at","o.created_at")).join(" AND "):"";
  const products=await env.DB.prepare("SELECT oi.product_name,SUM(oi.quantity) AS quantity,SUM(oi.line_total) AS revenue,COUNT(DISTINCT o.id) AS orders_count FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed'"+productWhere+" GROUP BY oi.product_name ORDER BY revenue DESC LIMIT 20").bind(...params).all();
     const productPairs=await env.DB.prepare("SELECT CASE WHEN oi1.product_name<oi2.product_name THEN oi1.product_name ELSE oi2.product_name END AS product_a,CASE WHEN oi1.product_name<oi2.product_name THEN oi2.product_name ELSE oi1.product_name END AS product_b,COUNT(DISTINCT o.id) AS orders_count,SUM(MIN(oi1.quantity,oi2.quantity)) AS paired_units FROM order_items oi1 JOIN order_items oi2 ON oi1.order_id=oi2.order_id AND oi1.id<oi2.id AND oi1.product_name<>oi2.product_name JOIN orders o ON o.id=oi1.order_id WHERE o.status='completed'"+productWhere+" GROUP BY product_a,product_b ORDER BY orders_count DESC,paired_units DESC LIMIT 10").bind(...params).all();
  const weakProducts=await env.DB.prepare("SELECT oi.product_name,SUM(oi.quantity) AS quantity,SUM(oi.line_total) AS revenue,COUNT(DISTINCT o.id) AS orders_count FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed'"+productWhere+" GROUP BY oi.product_name HAVING SUM(oi.quantity)>0 ORDER BY revenue ASC LIMIT 10").bind(...params).all();
  const phoneDigits="replace(replace(replace(replace(replace(replace(trim(customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.','')";
  const phoneKey="CASE WHEN length("+phoneDigits+")>=10 THEN substr("+phoneDigits+",-10) ELSE "+phoneDigits+" END";
  const customersSql="WITH period_orders AS (SELECT *, "+phoneKey+" AS phone_key FROM orders"+(where?where+" AND customer_phone IS NOT NULL AND trim(customer_phone)<>''":" WHERE customer_phone IS NOT NULL AND trim(customer_phone)<>''")+") SELECT MAX(customer_name) AS customer_name,phone_key AS customer_phone,COUNT(CASE WHEN status='completed' THEN 1 END) AS orders_count,SUM(CASE WHEN status='completed' THEN total_amount ELSE 0 END) AS revenue,AVG(CASE WHEN status='completed' THEN total_amount END) AS average_check,MIN(CASE WHEN status='completed' THEN created_at END) AS first_order,MAX(CASE WHEN status='completed' THEN created_at END) AS period_last_order,(SELECT MAX(o2.created_at) FROM orders o2 WHERE "+phoneKey.replaceAll("customer_phone","o2.customer_phone")+"=period_orders.phone_key AND o2.status='completed') AS last_order,CAST(julianday('now')-julianday((SELECT MAX(o3.created_at) FROM orders o3 WHERE "+phoneKey.replaceAll("customer_phone","o3.customer_phone")+"=period_orders.phone_key AND o3.status='completed')) AS INTEGER) AS days_since_last,(SELECT COUNT(*) FROM orders ol WHERE CASE WHEN length(replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''))>=10 THEN substr(replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''),-10) ELSE replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.','') END=period_orders.phone_key AND ol.status='completed') AS lifetime_orders,(SELECT COALESCE(SUM(ol.total_amount),0) FROM orders ol WHERE CASE WHEN length(replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''))>=10 THEN substr(replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''),-10) ELSE replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.','') END=period_orders.phone_key AND ol.status='completed') AS lifetime_revenue,(SELECT AVG(ol.total_amount) FROM orders ol WHERE CASE WHEN length(replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''))>=10 THEN substr(replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''),-10) ELSE replace(replace(replace(replace(replace(replace(trim(ol.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.','') END=period_orders.phone_key AND ol.status='completed') AS lifetime_average_check,(SELECT group_concat(product_name, ', ') FROM (SELECT oi.product_name AS product_name FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed' AND CASE WHEN length(replace(replace(replace(replace(replace(replace(trim(o.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''))>=10 THEN substr(replace(replace(replace(replace(replace(replace(trim(o.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.',''),-10) ELSE replace(replace(replace(replace(replace(replace(trim(o.customer_phone),' ',''),'-',''),'(',''),')',''),'+',''),'.','') END=period_orders.phone_key GROUP BY oi.product_name ORDER BY SUM(oi.quantity) DESC,oi.product_name LIMIT 3)) AS favorite_products FROM period_orders GROUP BY phone_key HAVING COUNT(CASE WHEN status='completed' THEN 1 END)>0 ORDER BY revenue DESC LIMIT 50";
  const customers=await env.DB.prepare(customersSql).bind(...params).all();
  const customerSummarySql="WITH period_orders AS (SELECT status, "+phoneKey+" AS phone_key FROM orders"+(where?where+" AND customer_phone IS NOT NULL AND trim(customer_phone)<>''":" WHERE customer_phone IS NOT NULL AND trim(customer_phone)<>''")+") SELECT COUNT(*) AS customers_count,SUM(CASE WHEN order_count>=2 THEN 1 ELSE 0 END) AS repeat_customers,SUM(CASE WHEN order_count=1 THEN 1 ELSE 0 END) AS one_time_customers FROM (SELECT phone_key,COUNT(*) AS order_count FROM period_orders WHERE status='completed' GROUP BY phone_key)";
  const customerSummary=await env.DB.prepare(customerSummarySql).bind(...params).first();
  const retentionSql="WITH all_completed AS (SELECT id,created_at,status, "+phoneKey.replaceAll("customer_phone","customer_phone")+" AS phone_key FROM orders WHERE status='completed' AND customer_phone IS NOT NULL AND trim(customer_phone)<>''), period_completed AS (SELECT id,created_at,phone_key FROM all_completed"+(from?" WHERE date(created_at)>=date(?)":"")+(to?(from?" AND":" WHERE")+" date(created_at)<=date(?)":"")+"), first_orders AS (SELECT phone_key,MIN(created_at) AS first_order,COUNT(*) AS lifetime_orders FROM all_completed GROUP BY phone_key), period_ranked AS (SELECT phone_key,created_at,LAG(created_at) OVER(PARTITION BY phone_key ORDER BY created_at,id) AS previous_order FROM period_completed), period_stats AS (SELECT COUNT(DISTINCT p.phone_key) AS active_customers,SUM(CASE WHEN f.first_order=p.first_period_order THEN 1 ELSE 0 END) AS new_customers,SUM(CASE WHEN f.first_order<p.first_period_order THEN 1 ELSE 0 END) AS returning_customers FROM (SELECT phone_key,MIN(created_at) AS first_period_order FROM period_completed GROUP BY phone_key) p JOIN first_orders f ON f.phone_key=p.phone_key) SELECT ps.active_customers,ps.new_customers,ps.returning_customers,(SELECT COUNT(*) FROM (SELECT phone_key FROM period_completed GROUP BY phone_key HAVING COUNT(*)>=2)) AS repeat_within_period, (SELECT ROUND(AVG(julianday(created_at)-julianday(previous_order)),1) FROM period_ranked WHERE previous_order IS NOT NULL) AS avg_days_between_purchases FROM period_stats ps";
  const retentionParams=[...params];
  const customerRetention=await env.DB.prepare(retentionSql).bind(...retentionParams).first();
  const productDemandTrend=await env.DB.prepare("WITH bounds AS (SELECT date(?,'start of month') AS current_start,date(?) AS current_end,date(?,'start of month','-1 month') AS previous_start,date(?,'start of month') AS current_month_start,date(?,'start of month','-1 day') AS previous_month_end,CAST(strftime('%d',?) AS INTEGER) AS day_number), monthly AS (SELECT oi.product_name,CASE WHEN date(o.created_at)>=b.current_start THEN 'current' ELSE 'previous' END AS period,SUM(oi.quantity) AS quantity,SUM(oi.line_total) AS revenue,COUNT(DISTINCT o.id) AS orders_count FROM order_items oi JOIN orders o ON o.id=oi.order_id CROSS JOIN bounds b WHERE o.status='completed' AND ((date(o.created_at)>=b.current_start AND date(o.created_at)<=b.current_end) OR (date(o.created_at)>=b.previous_start AND date(o.created_at)<=min(date(b.previous_start,'+'||(b.day_number-1)||' days'),b.previous_month_end))) GROUP BY oi.product_name,period), names AS (SELECT product_name FROM monthly GROUP BY product_name) SELECT n.product_name,COALESCE(c.quantity,0) AS current_quantity,COALESCE(p.quantity,0) AS previous_quantity,COALESCE(c.revenue,0) AS current_revenue,COALESCE(p.revenue,0) AS previous_revenue,COALESCE(c.orders_count,0) AS current_orders,COALESCE(p.orders_count,0) AS previous_orders,CASE WHEN COALESCE(p.revenue,0)>0 THEN ROUND((COALESCE(c.revenue,0)-p.revenue)*100.0/p.revenue,1) ELSE NULL END AS revenue_change_pct FROM names n LEFT JOIN monthly c ON c.product_name=n.product_name AND c.period='current' LEFT JOIN monthly p ON p.product_name=n.product_name AND p.period='previous' ORDER BY current_revenue DESC,previous_revenue DESC LIMIT 50").bind(today,today,today,today,today,today).all();
  const dormantProducts=await env.DB.prepare("SELECT oi.product_name,MAX(date(o.created_at)) AS last_sale_date,CAST(julianday(date(?))-julianday(MAX(date(o.created_at))) AS INTEGER) AS days_without_sales,SUM(oi.quantity) AS lifetime_quantity,COUNT(DISTINCT o.id) AS lifetime_orders,SUM(oi.line_total) AS lifetime_revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed' AND o.created_at IS NOT NULL AND date(o.created_at)<=date(?) GROUP BY oi.product_name HAVING julianday(date(?))-julianday(MAX(date(o.created_at)))>=60 ORDER BY days_without_sales DESC,lifetime_revenue ASC LIMIT 100").bind(today,today,today).all();
  const flowerSeasonality=await env.DB.prepare("WITH yearly AS (SELECT m.item_id,i.name AS item_name,i.unit,CAST(strftime('%m',m.created_at) AS INTEGER) AS month_num,CAST(strftime('%Y',m.created_at) AS INTEGER) AS year_num,SUM(-m.qty_delta) AS used_qty FROM inventory_movements m JOIN inventory_items i ON i.id=m.item_id WHERE m.movement_type='consumption' AND m.order_id IS NOT NULL AND i.category='flowers' AND m.qty_delta<0 AND m.created_at IS NOT NULL GROUP BY m.item_id,month_num,year_num), ranked AS (SELECT *,COUNT(*) OVER(PARTITION BY item_id,month_num) AS seasons,ROUND(AVG(used_qty) OVER(PARTITION BY item_id,month_num),2) AS avg_month_qty,SUM(used_qty) OVER(PARTITION BY item_id,month_num) AS total_month_qty,ROW_NUMBER() OVER(PARTITION BY item_id,month_num ORDER BY year_num DESC) AS recency FROM yearly) SELECT item_id,item_name,unit,month_num,CASE month_num WHEN 1 THEN 'Январь' WHEN 2 THEN 'Февраль' WHEN 3 THEN 'Март' WHEN 4 THEN 'Апрель' WHEN 5 THEN 'Май' WHEN 6 THEN 'Июнь' WHEN 7 THEN 'Июль' WHEN 8 THEN 'Август' WHEN 9 THEN 'Сентябрь' WHEN 10 THEN 'Октябрь' WHEN 11 THEN 'Ноябрь' ELSE 'Декабрь' END AS month_name,seasons,avg_month_qty,total_month_qty,used_qty AS latest_year_qty,year_num AS latest_year FROM ranked WHERE recency=1 ORDER BY month_num,item_name LIMIT 300").all();
  const monthly=await env.DB.prepare("SELECT substr(created_at,1,7) AS month,COUNT(*) AS orders_count,SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed_count,SUM(CASE WHEN status='completed' THEN total_amount ELSE 0 END) AS revenue,AVG(CASE WHEN status='completed' THEN total_amount END) AS average_check FROM orders"+where+" GROUP BY substr(created_at,1,7) ORDER BY month").bind(...params).all();
  const holidayDemand=await env.DB.prepare("WITH completed AS (SELECT id,created_at,total_amount FROM orders WHERE status='completed' AND created_at IS NOT NULL), events AS (SELECT '14 февраля' AS event_name,substr(created_at,1,4) AS year, id,total_amount,created_at FROM completed WHERE date(created_at) BETWEEN date(substr(created_at,1,4)||'-02-14','-3 day') AND date(substr(created_at,1,4)||'-02-14','+3 day') UNION ALL SELECT '8 марта',substr(created_at,1,4),id,total_amount,created_at FROM completed WHERE date(created_at) BETWEEN date(substr(created_at,1,4)||'-03-08','-3 day') AND date(substr(created_at,1,4)||'-03-08','+3 day') UNION ALL SELECT '1 сентября',substr(created_at,1,4),id,total_amount,created_at FROM completed WHERE date(created_at) BETWEEN date(substr(created_at,1,4)||'-09-01','-3 day') AND date(substr(created_at,1,4)||'-09-01','+3 day')) SELECT event_name,year,COUNT(DISTINCT id) AS completed_orders,SUM(total_amount) AS revenue,AVG(total_amount) AS average_check FROM events GROUP BY event_name,year ORDER BY year DESC,event_name").all();
  const holidayStockPlan=await env.DB.prepare("WITH event_windows AS (SELECT '14 февраля' AS event_name,substr(created_at,1,4) AS year,datetime(substr(created_at,1,4)||'-02-14','-3 days') AS start_at,datetime(substr(created_at,1,4)||'-02-14','+4 days') AS end_at FROM orders WHERE created_at IS NOT NULL UNION ALL SELECT '8 марта',substr(created_at,1,4),datetime(substr(created_at,1,4)||'-03-08','-3 days'),datetime(substr(created_at,1,4)||'-03-08','+4 days') FROM orders WHERE created_at IS NOT NULL UNION ALL SELECT '1 сентября',substr(created_at,1,4),datetime(substr(created_at,1,4)||'-09-01','-3 days'),datetime(substr(created_at,1,4)||'-09-01','+4 days') FROM orders WHERE created_at IS NOT NULL), yearly_use AS (SELECT e.event_name,e.year,m.item_id,SUM(-m.qty_delta) AS used_qty,COUNT(DISTINCT m.order_id) AS orders_count FROM event_windows e JOIN inventory_movements m ON m.created_at>=e.start_at AND m.created_at<e.end_at AND m.movement_type='consumption' AND m.order_id IS NOT NULL GROUP BY e.event_name,e.year,m.item_id), avg_use AS (SELECT event_name,item_id,COUNT(*) AS seasons,SUM(used_qty) AS historical_qty,AVG(used_qty) AS avg_qty,AVG(orders_count) AS avg_orders FROM yearly_use GROUP BY event_name,item_id) SELECT a.event_name,i.id AS item_id,i.name AS item_name,i.unit,ROUND(a.avg_qty,2) AS avg_event_qty,ROUND(a.historical_qty,2) AS historical_qty,a.seasons,ROUND(a.avg_orders,1) AS avg_orders,ROUND(COALESCE((SELECT SUM(b.qty_remaining) FROM inventory_batches b WHERE b.item_id=i.id),0),2) AS stock_qty,ROUND(MAX(0,a.avg_qty-COALESCE((SELECT SUM(b.qty_remaining) FROM inventory_batches b WHERE b.item_id=i.id),0)),2) AS suggested_purchase_qty FROM avg_use a JOIN inventory_items i ON i.id=a.item_id WHERE i.is_active=1 ORDER BY a.event_name,suggested_purchase_qty DESC").all();
  const inventoryLosses=await env.DB.prepare("SELECT i.name AS item_name,i.unit,CASE WHEN m.note LIKE 'LOSS:%' THEN substr(m.note,6,instr(m.note,'|')-6) ELSE 'unclassified' END AS reason,COUNT(*) AS writeoff_lines,SUM(-m.qty_delta) AS quantity,SUM(-m.qty_delta*m.unit_cost) AS loss_cost FROM inventory_movements m JOIN inventory_items i ON i.id=m.item_id WHERE m.movement_type='writeoff'"+(clauses.length?" AND "+clauses.map(c=>c.replaceAll("created_at","m.created_at")).join(" AND "):"")+" GROUP BY i.id,reason ORDER BY loss_cost DESC").bind(...params).all();
  const monthlyLosses=await env.DB.prepare("SELECT substr(m.created_at,1,7) AS month,CASE WHEN m.note LIKE 'LOSS:%' THEN substr(m.note,6,instr(m.note,'|')-6) ELSE 'unclassified' END AS reason,COUNT(*) AS writeoff_lines,SUM(-m.qty_delta) AS quantity,SUM(-m.qty_delta*m.unit_cost) AS loss_cost FROM inventory_movements m WHERE m.movement_type='writeoff'"+(clauses.length?" AND "+clauses.map(c=>c.replaceAll("created_at","m.created_at")).join(" AND "):"")+" GROUP BY month,reason ORDER BY month DESC,loss_cost DESC LIMIT 120").bind(...params).all();
  const lossSummary=await env.DB.prepare("SELECT COUNT(*) AS writeoff_lines,SUM(-m.qty_delta) AS quantity,SUM(-m.qty_delta*m.unit_cost) AS loss_cost,COUNT(DISTINCT m.item_id) AS affected_items FROM inventory_movements m WHERE m.movement_type='writeoff'"+(clauses.length?" AND "+clauses.map(c=>c.replaceAll("created_at","m.created_at")).join(" AND "):"")).bind(...params).first();
  const supplierLosses=await env.DB.prepare("SELECT COALESCE(NULLIF(trim(b.supplier),''),'Поставщик не указан / партия не связана') AS supplier,COUNT(*) AS writeoff_lines,SUM(-m.qty_delta) AS quantity,SUM(-m.qty_delta*m.unit_cost) AS loss_cost,COUNT(DISTINCT m.batch_id) AS affected_batches,COUNT(DISTINCT m.item_id) AS affected_items,MAX(m.created_at) AS last_writeoff FROM inventory_movements m LEFT JOIN inventory_batches b ON b.id=m.batch_id WHERE m.movement_type='writeoff'"+(clauses.length?" AND "+clauses.map(c=>c.replaceAll("created_at","m.created_at")).join(" AND "):"")+" GROUP BY COALESCE(NULLIF(lower(trim(b.supplier)),''),'__unknown__') ORDER BY loss_cost DESC").bind(...params).all();
  const supplierLossItems=await env.DB.prepare("SELECT COALESCE(NULLIF(trim(b.supplier),''),'Поставщик не указан / партия не связана') AS supplier,i.name AS item_name,i.unit,CASE WHEN m.note LIKE 'LOSS:%' AND instr(m.note,'|')>0 THEN substr(m.note,6,instr(m.note,'|')-6) ELSE 'unclassified' END AS reason,SUM(-m.qty_delta) AS quantity,SUM(-m.qty_delta*m.unit_cost) AS loss_cost,COUNT(*) AS writeoff_lines FROM inventory_movements m JOIN inventory_items i ON i.id=m.item_id LEFT JOIN inventory_batches b ON b.id=m.batch_id WHERE m.movement_type='writeoff'"+(clauses.length?" AND "+clauses.map(c=>c.replaceAll("created_at","m.created_at")).join(" AND "):"")+" GROUP BY COALESCE(NULLIF(lower(trim(b.supplier)),''),'__unknown__'),i.id,reason ORDER BY loss_cost DESC LIMIT 100").bind(...params).all();
  const orderProfitability=await env.DB.prepare("WITH item_costs AS (SELECT oi.order_id,SUM(oic.total_cost) AS item_cost FROM order_items oi JOIN order_item_costs oic ON oic.order_item_id=oi.id GROUP BY oi.order_id),direct_costs AS (SELECT order_id,packaging_cost+other_cost AS extra_cost FROM order_direct_costs) SELECT o.id,o.public_id,o.customer_name,o.created_at,o.total_amount AS revenue,COALESCE(ic.item_cost,0) AS material_cost,COALESCE(dc.extra_cost,0) AS extra_cost,COALESCE(ic.item_cost,0)+COALESCE(dc.extra_cost,0) AS direct_cost,o.total_amount-COALESCE(ic.item_cost,0)-COALESCE(dc.extra_cost,0) AS gross_profit,CASE WHEN o.total_amount>0 THEN ROUND((o.total_amount-COALESCE(ic.item_cost,0)-COALESCE(dc.extra_cost,0))*100.0/o.total_amount,1) ELSE 0 END AS gross_margin FROM orders o JOIN inventory_order_deductions d ON d.order_id=o.id LEFT JOIN item_costs ic ON ic.order_id=o.id LEFT JOIN direct_costs dc ON dc.order_id=o.id WHERE o.status='completed' AND NOT "+incompleteCostCondition+(from?" AND date(o.created_at)>=date(?)":"")+(to?" AND date(o.created_at)<=date(?)":"")+" ORDER BY gross_margin ASC,gross_profit ASC LIMIT 100").bind(...params).all();
  const salesForecast=await env.DB.prepare("WITH item_costs AS (SELECT oi.order_id,SUM(oic.total_cost) AS cost FROM order_items oi JOIN order_item_costs oic ON oic.order_item_id=oi.id GROUP BY oi.order_id),direct_costs AS (SELECT order_id,packaging_cost+other_cost AS extra_cost FROM order_direct_costs),tracked AS (SELECT o.id,o.total_amount,COALESCE(ic.cost,0)+COALESCE(dc.extra_cost,0) AS direct_cost FROM orders o JOIN inventory_order_deductions d ON d.order_id=o.id LEFT JOIN item_costs ic ON ic.order_id=o.id LEFT JOIN direct_costs dc ON dc.order_id=o.id WHERE o.status='completed' AND NOT "+incompleteCostCondition+" AND date(o.created_at)>=date('now','-60 days') AND date(o.created_at)<date('now')),recent AS (SELECT COUNT(*) AS orders_count,COALESCE(SUM(total_amount),0) AS revenue,COALESCE(SUM(direct_cost),0) AS direct_cost FROM tracked),backlog AS (SELECT COUNT(*) AS open_orders,COALESCE(SUM(total_amount),0) AS open_order_value FROM orders WHERE status NOT IN ('completed','cancelled')),usage_30d AS (SELECT item_id,SUM(-qty_delta) AS used_30d FROM inventory_movements WHERE movement_type='consumption' AND qty_delta<0 AND created_at>=datetime('now','-30 days') GROUP BY item_id),pending AS (SELECT r.item_id,SUM(oi.quantity*r.quantity_per_item) AS pending_qty FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN inventory_recipes r ON lower(trim(r.product_name))=lower(trim(oi.product_name)) WHERE o.status NOT IN ('completed','cancelled') GROUP BY r.item_id),stock AS (SELECT i.id,i.min_stock,COALESCE(SUM(b.qty_remaining),0) AS stock_qty,CASE WHEN SUM(b.qty_remaining)>0 THEN SUM(b.qty_remaining*b.unit_cost)/SUM(b.qty_remaining) ELSE COALESCE((SELECT m.unit_cost FROM inventory_movements m WHERE m.item_id=i.id AND m.movement_type='receipt' ORDER BY m.id DESC LIMIT 1),0) END AS avg_unit_cost FROM inventory_items i LEFT JOIN inventory_batches b ON b.item_id=i.id WHERE i.is_active=1 GROUP BY i.id),procurement AS (SELECT COALESCE(SUM(MAX(0,MAX(s.min_stock,COALESCE(u.used_30d,0)/30.0*14+COALESCE(p.pending_qty,0))-s.stock_qty)*s.avg_unit_cost),0) AS estimated_purchase_cost FROM stock s LEFT JOIN usage_30d u ON u.item_id=s.id LEFT JOIN pending p ON p.item_id=s.id) SELECT 60 AS history_days,ROUND(revenue/60.0,2) AS avg_daily_revenue,ROUND(orders_count/60.0,2) AS avg_daily_orders,ROUND(CASE WHEN orders_count>0 THEN revenue*1.0/orders_count ELSE 0 END,0) AS average_check,orders_count AS completed_orders_60d,revenue AS completed_revenue_60d,direct_cost AS tracked_direct_cost_60d,ROUND((revenue-direct_cost)/60.0,2) AS avg_daily_gross_profit,open_orders,open_order_value,ROUND(revenue/60.0*7,0) AS revenue_7d,ROUND(revenue/60.0*14,0) AS revenue_14d,ROUND(revenue/60.0*30,0) AS revenue_30d,ROUND(orders_count/60.0*7,1) AS orders_7d,ROUND(orders_count/60.0*14,1) AS orders_14d,ROUND(orders_count/60.0*30,1) AS orders_30d,ROUND((revenue-direct_cost)/60.0*7,0) AS gross_profit_7d,ROUND((revenue-direct_cost)/60.0*14,0) AS gross_profit_14d,ROUND((revenue-direct_cost)/60.0*30,0) AS gross_profit_30d,ROUND((SELECT estimated_purchase_cost FROM procurement),0) AS estimated_purchase_cost_14d FROM recent CROSS JOIN backlog").first();
  const seasonalityRows=await env.DB.prepare("WITH years AS (SELECT COUNT(DISTINCT strftime('%Y',created_at)) AS years_count FROM orders WHERE status='completed' AND date(created_at)>=date('now','-1095 days')),months(month) AS (VALUES(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12)),monthly AS (SELECT CAST(strftime('%m',created_at) AS INTEGER) AS month,COUNT(*) AS orders_count FROM orders WHERE status='completed' AND date(created_at)>=date('now','-1095 days') GROUP BY CAST(strftime('%m',created_at) AS INTEGER)),month_avg AS (SELECT months.month,COALESCE(monthly.orders_count,0)*1.0/CASE WHEN years.years_count>0 THEN years.years_count ELSE 1 END AS avg_orders,years.years_count FROM months CROSS JOIN years LEFT JOIN monthly ON monthly.month=months.month),baseline AS (SELECT AVG(avg_orders) AS avg_orders FROM month_avg) SELECT month,avg_orders,years_count,CASE WHEN baseline.avg_orders>0 THEN avg_orders/baseline.avg_orders ELSE 1 END AS factor FROM month_avg CROSS JOIN baseline ORDER BY month").all();
  const seasonalityParts=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Tomsk",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(part=>[part.type,part.value]));
  const seasonalityMonth=Number(seasonalityParts.month),seasonalityDay=Number(seasonalityParts.day),seasonalityYear=Number(seasonalityParts.year);
  const seasonalityDaysInMonth=new Date(Date.UTC(seasonalityYear,seasonalityMonth,0)).getUTCDate();
  const seasonalityDaysCurrent=Math.min(30,seasonalityDaysInMonth-seasonalityDay+1),seasonalityNextMonth=seasonalityMonth===12?1:seasonalityMonth+1;
  const seasonalityByMonth=new Map((seasonalityRows.results||[]).map(row=>[Number(row.month),Number(row.factor)||1]));
  const seasonalityHistoryYears=Number(seasonalityRows.results?.[0]?.years_count||0);
  const rawSeasonalityFactor=((seasonalityByMonth.get(seasonalityMonth)||1)*seasonalityDaysCurrent+(seasonalityByMonth.get(seasonalityNextMonth)||1)*(30-seasonalityDaysCurrent))/30;
  const seasonalityApplied=seasonalityHistoryYears>=2;
  const seasonalityFactor=seasonalityApplied?Math.min(1.6,Math.max(0.6,rawSeasonalityFactor)):1;
  if(salesForecast){
   salesForecast.seasonality_applied=seasonalityApplied;
   salesForecast.seasonality_history_years=seasonalityHistoryYears;
   salesForecast.seasonality_factor=Math.round(seasonalityFactor*100)/100;
   salesForecast.seasonal_revenue_30d=Math.round(Number(salesForecast.revenue_30d||0)*seasonalityFactor);
   salesForecast.seasonal_orders_30d=Math.round(Number(salesForecast.orders_30d||0)*seasonalityFactor*10)/10;
   salesForecast.seasonal_gross_profit_30d=Math.round(Number(salesForecast.gross_profit_30d||0)*seasonalityFactor);
  }
  const activityClauses=[],activityParams=[];
  if(from){activityClauses.push("date(e.created_at)>=date(?)");activityParams.push(from);}
  if(to){activityClauses.push("date(e.created_at)<=date(?)");activityParams.push(to);}
  const activityWhere=activityClauses.length?" WHERE "+activityClauses.join(" AND "):"";
  const employeeActivity=await env.DB.prepare("SELECT e.actor_employee_id,e.actor_name,e.actor_role,COUNT(*) AS events_count,COUNT(DISTINCT e.order_id) AS orders_touched,SUM(CASE WHEN e.event_type='status_changed' THEN 1 ELSE 0 END) AS status_changes,SUM(CASE WHEN e.event_type='contact' THEN 1 ELSE 0 END) AS contacts,COUNT(DISTINCT CASE WHEN e.event_type='status_changed' AND e.description LIKE '%→ completed%' THEN e.order_id END) AS completed_orders,COUNT(DISTINCT CASE WHEN e.event_type='status_changed' AND e.description LIKE '%→ cancelled%' THEN e.order_id END) AS cancelled_orders,MAX(e.created_at) AS last_activity FROM order_events e"+activityWhere+" GROUP BY e.actor_role,e.actor_employee_id,e.actor_name ORDER BY events_count DESC,orders_touched DESC").bind(...activityParams).all();
  const staleOrders=await env.DB.prepare("SELECT public_id,customer_name,customer_phone,status,assigned_to,updated_at,ROUND((julianday('now')-julianday(updated_at))*24,1) AS idle_hours,CASE WHEN (julianday('now')-julianday(updated_at))*24>=72 THEN 'critical' WHEN (julianday('now')-julianday(updated_at))*24>=48 THEN 'high' ELSE 'warning' END AS attention_level FROM orders WHERE status NOT IN ('completed','cancelled') AND datetime(updated_at)<=datetime('now','-24 hours') ORDER BY updated_at ASC LIMIT 100").all();
  const staleOrderSummary=await env.DB.prepare("SELECT COUNT(*) AS count,SUM(CASE WHEN (julianday('now')-julianday(updated_at))*24>=72 THEN 1 ELSE 0 END) AS critical_count,SUM(CASE WHEN (julianday('now')-julianday(updated_at))*24>=48 AND (julianday('now')-julianday(updated_at))*24<72 THEN 1 ELSE 0 END) AS high_count,SUM(CASE WHEN (julianday('now')-julianday(updated_at))*24>=24 AND (julianday('now')-julianday(updated_at))*24<48 THEN 1 ELSE 0 END) AS warning_count FROM orders WHERE status NOT IN ('completed','cancelled') AND datetime(updated_at)<=datetime('now','-24 hours')").first();
  const overdueDeliveries=await env.DB.prepare("SELECT public_id,customer_name,customer_phone,status,assigned_to,delivery_address,delivery_date,delivery_time,CAST(julianday(date('now','+7 hours'))-julianday(date(delivery_date)) AS INTEGER) AS days_overdue FROM orders WHERE status NOT IN ('completed','cancelled') AND date(delivery_date) IS NOT NULL AND date(delivery_date)<date('now','+7 hours') ORDER BY date(delivery_date) ASC LIMIT 100").all();
  const overdueDeliverySummary=await env.DB.prepare("SELECT COUNT(*) AS count FROM orders WHERE status NOT IN ('completed','cancelled') AND date(delivery_date) IS NOT NULL AND date(delivery_date)<date('now','+7 hours')").first();
  const upcomingDeliveries=await env.DB.prepare("SELECT public_id,customer_name,customer_phone,status,assigned_to,delivery_address,delivery_date,delivery_time,CASE WHEN date(delivery_date)=date('now','+7 hours') THEN 'today' ELSE 'tomorrow' END AS delivery_window FROM orders WHERE status NOT IN ('completed','cancelled') AND date(delivery_date)>=date('now','+7 hours') AND date(delivery_date)<=date('now','+7 hours','+1 day') ORDER BY date(delivery_date),delivery_time LIMIT 100").all();
  const upcomingDeliverySummary=await env.DB.prepare("SELECT COUNT(*) AS count,SUM(CASE WHEN date(delivery_date)=date('now','+7 hours') THEN 1 ELSE 0 END) AS today_count,SUM(CASE WHEN date(delivery_date)=date('now','+7 hours','+1 day') THEN 1 ELSE 0 END) AS tomorrow_count FROM orders WHERE status NOT IN ('completed','cancelled') AND date(delivery_date)>=date('now','+7 hours') AND date(delivery_date)<=date('now','+7 hours','+1 day')").first();
  const deliveryLoad=await env.DB.prepare("SELECT date(o.delivery_date) AS delivery_day,COUNT(*) AS orders_count,SUM(CASE WHEN COALESCE(o.assigned_to,'')='' THEN 1 ELSE 0 END) AS unassigned_count,SUM(CASE WHEN COALESCE(o.assigned_to,'')<>'' THEN 1 ELSE 0 END) AS assigned_count,COALESCE(SUM(items.item_lines),0) AS item_lines,COALESCE(SUM(items.item_units),0) AS item_units,COALESCE(SUM(items.distinct_products),0) AS distinct_products FROM orders o LEFT JOIN (SELECT order_id,COUNT(*) AS item_lines,COALESCE(SUM(quantity),0) AS item_units,COUNT(DISTINCT lower(trim(product_name))) AS distinct_products FROM order_items GROUP BY order_id) items ON items.order_id=o.id WHERE o.status NOT IN ('completed','cancelled') AND date(o.delivery_date)>=date('now','+7 hours') AND date(o.delivery_date)<=date('now','+7 hours','+13 days') GROUP BY date(o.delivery_date) ORDER BY delivery_day").all();
  const deliveryLoadSummary=await env.DB.prepare("SELECT COUNT(*) AS orders_count,SUM(CASE WHEN COALESCE(assigned_to,'')='' THEN 1 ELSE 0 END) AS unassigned_count,COUNT(DISTINCT date(delivery_date)) AS active_days FROM orders WHERE status NOT IN ('completed','cancelled') AND date(delivery_date)>=date('now','+7 hours') AND date(delivery_date)<=date('now','+7 hours','+13 days')").first();
  const lossEfficiency=await env.DB.prepare("SELECT SUM(CASE WHEN movement_type='writeoff' THEN -qty_delta*unit_cost ELSE 0 END) AS loss_cost,SUM(CASE WHEN movement_type='consumption' THEN -qty_delta*unit_cost WHEN movement_type='return' THEN -qty_delta*unit_cost ELSE 0 END) AS net_order_cost FROM inventory_movements WHERE movement_type IN ('writeoff','consumption','return')"+(clauses.length?" AND "+clauses.map(c=>c.replaceAll("created_at","created_at")).join(" AND "):"")).bind(...params).first();
  const lossRateBase=Number(lossEfficiency?.loss_cost||0)+Math.max(0,Number(lossEfficiency?.net_order_cost||0));
  const lossRate=lossRateBase>0?Math.round(Number(lossEfficiency?.loss_cost||0)*1000/lossRateBase)/10:0;
  const daily=await env.DB.prepare("SELECT substr(created_at,1,10) AS day,COUNT(*) AS orders_count,SUM(CASE WHEN status='completed' THEN total_amount ELSE 0 END) AS revenue FROM orders"+where+" GROUP BY substr(created_at,1,10) ORDER BY day").bind(...params).all();
  const incompleteCostCondition="(NOT EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id) OR EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND NOT EXISTS(SELECT 1 FROM order_item_costs oic WHERE oic.order_item_id=oi.id)) OR EXISTS(SELECT 1 FROM order_item_costs oic WHERE oic.order_item_id IN (SELECT id FROM order_items WHERE order_id=o.id) AND ABS(COALESCE((SELECT SUM(oic2.quantity) FROM order_items oi2 JOIN order_item_costs oic2 ON oic2.order_item_id=oi2.id WHERE oi2.order_id=o.id AND oic2.inventory_item_id=oic.inventory_item_id),0)-COALESCE((SELECT SUM(-m.qty_delta) FROM inventory_movements m WHERE m.order_id=o.id AND m.item_id=oic.inventory_item_id AND m.movement_type='consumption'),0))>0.0000001) OR EXISTS(SELECT 1 FROM inventory_movements m WHERE m.order_id=o.id AND m.movement_type='consumption' AND NOT EXISTS(SELECT 1 FROM order_items oi JOIN order_item_costs oic ON oic.order_item_id=oi.id WHERE oi.order_id=o.id AND oic.inventory_item_id=m.item_id)) OR EXISTS(SELECT 1 FROM order_items oi JOIN order_item_costs oic ON oic.order_item_id=oi.id WHERE oi.order_id=o.id GROUP BY oic.inventory_item_id HAVING ABS(SUM(oic.total_cost)-COALESCE((SELECT SUM(-m.qty_delta*m.unit_cost) FROM inventory_movements m WHERE m.order_id=o.id AND m.movement_type='consumption' AND m.item_id=oic.inventory_item_id),0))>1))";
  const profit=await env.DB.prepare("SELECT COUNT(DISTINCT o.id) AS tracked_orders,SUM(o.total_amount) AS tracked_revenue,SUM(COALESCE(c.cost,0)+COALESCE(dc.packaging_cost,0)+COALESCE(dc.other_cost,0)) AS direct_cost,SUM(o.total_amount)-SUM(COALESCE(c.cost,0)+COALESCE(dc.packaging_cost,0)+COALESCE(dc.other_cost,0)) AS gross_profit,CASE WHEN SUM(o.total_amount)>0 THEN ROUND((SUM(o.total_amount)-SUM(COALESCE(c.cost,0)+COALESCE(dc.packaging_cost,0)+COALESCE(dc.other_cost,0)))*100.0/SUM(o.total_amount),1) ELSE 0 END AS gross_margin FROM orders o LEFT JOIN (SELECT oi.order_id,SUM(oic.total_cost) AS cost FROM order_items oi JOIN order_item_costs oic ON oic.order_item_id=oi.id GROUP BY oi.order_id) c ON c.order_id=o.id LEFT JOIN order_direct_costs dc ON dc.order_id=o.id WHERE o.status='completed' AND EXISTS(SELECT 1 FROM inventory_order_deductions d WHERE d.order_id=o.id) AND NOT "+incompleteCostCondition+(from?" AND date(o.created_at)>=date(?)":"")+(to?" AND date(o.created_at)<=date(?)":"")).bind(...params).first();
  const untracked=await env.DB.prepare("SELECT COUNT(*) AS count FROM orders o WHERE o.status='completed' AND (NOT EXISTS(SELECT 1 FROM inventory_order_deductions d WHERE d.order_id=o.id) OR "+incompleteCostCondition+")"+(from?" AND date(o.created_at)>=date(?)":"")+(to?" AND date(o.created_at)<=date(?)":"")).bind(...params).first();
  const untrackedDetails=await env.DB.prepare("SELECT o.public_id,o.customer_name,o.created_at,o.total_amount,CASE WHEN NOT EXISTS(SELECT 1 FROM inventory_order_deductions d WHERE d.order_id=o.id) THEN 'Нет складского списания' WHEN NOT EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id) THEN 'Нет расшифровки позиций заказа' WHEN EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND NOT EXISTS(SELECT 1 FROM order_item_costs oic WHERE oic.order_item_id=oi.id)) THEN 'Не рассчитана себестоимость одной или нескольких позиций' WHEN EXISTS(SELECT 1 FROM order_item_costs oic WHERE oic.order_item_id IN (SELECT id FROM order_items WHERE order_id=o.id) AND ABS(COALESCE((SELECT SUM(oic2.quantity) FROM order_items oi2 JOIN order_item_costs oic2 ON oic2.order_item_id=oi2.id WHERE oi2.order_id=o.id AND oic2.inventory_item_id=oic.inventory_item_id),0)-COALESCE((SELECT SUM(-m.qty_delta) FROM inventory_movements m WHERE m.order_id=o.id AND m.item_id=oic.inventory_item_id AND m.movement_type='consumption'),0))>0.0000001) THEN 'Расхождение между рецептурой и списанием' WHEN EXISTS(SELECT 1 FROM inventory_movements m WHERE m.order_id=o.id AND m.movement_type='consumption' AND NOT EXISTS(SELECT 1 FROM order_items oi JOIN order_item_costs oic ON oic.order_item_id=oi.id WHERE oi.order_id=o.id AND oic.inventory_item_id=m.item_id)) THEN 'Есть списанный материал без привязки к позиции' ELSE 'Требуется проверка складского учёта' END AS reason FROM orders o WHERE o.status='completed' AND (NOT EXISTS(SELECT 1 FROM inventory_order_deductions d WHERE d.order_id=o.id) OR "+incompleteCostCondition+")"+(from?" AND date(o.created_at)>=date(?)":"")+(to?" AND date(o.created_at)<=date(?)":"")+" ORDER BY o.created_at DESC LIMIT 100").bind(...params).all();

  const productProfit=await env.DB.prepare("SELECT oi.product_name,SUM(oi.quantity) AS quantity,COUNT(DISTINCT o.id) AS orders_count,SUM(oi.line_total) AS revenue,SUM(COALESCE(ic.cost,0)+COALESCE(oc.allocated_cost,0)) AS direct_cost,SUM(oi.line_total)-SUM(COALESCE(ic.cost,0)+COALESCE(oc.allocated_cost,0)) AS gross_profit,CASE WHEN SUM(oi.line_total)>0 THEN ROUND((SUM(oi.line_total)-SUM(COALESCE(ic.cost,0)+COALESCE(oc.allocated_cost,0)))*100.0/SUM(oi.line_total),1) ELSE 0 END AS gross_margin FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN inventory_order_deductions d ON d.order_id=o.id LEFT JOIN (SELECT order_item_id,SUM(total_cost) AS cost FROM order_item_costs GROUP BY order_item_id) ic ON ic.order_item_id=oi.id LEFT JOIN (SELECT oi2.id AS order_item_id,CASE WHEN totals.items_revenue>0 THEN (COALESCE(dc.packaging_cost,0)+COALESCE(dc.other_cost,0))*oi2.line_total*1.0/totals.items_revenue ELSE 0 END AS allocated_cost FROM order_items oi2 JOIN (SELECT order_id,SUM(line_total) AS items_revenue FROM order_items GROUP BY order_id) totals ON totals.order_id=oi2.order_id LEFT JOIN order_direct_costs dc ON dc.order_id=oi2.order_id) oc ON oc.order_item_id=oi.id WHERE o.status='completed' AND NOT "+incompleteCostCondition+productWhere+(from?" AND date(o.created_at)>=date(?)":"")+(to?" AND date(o.created_at)<=date(?)":"")+" GROUP BY oi.product_name ORDER BY gross_profit DESC").bind(...params,...params).all();
  return json({ok:true,employeeActivity:employeeActivity.results||[],staleOrders:staleOrders.results||[],staleOrderCount:Number(staleOrderSummary?.count||0),overdueDeliveries:overdueDeliveries.results||[],overdueDeliveryCount:Number(overdueDeliverySummary?.count||0),upcomingDeliveries:upcomingDeliveries.results||[],upcomingDeliveryCount:Number(upcomingDeliverySummary?.count||0),upcomingDeliverySummary:{today:Number(upcomingDeliverySummary?.today_count||0),tomorrow:Number(upcomingDeliverySummary?.tomorrow_count||0)},deliveryLoad:deliveryLoad.results||[],deliveryLoadSummary:{orders:Number(deliveryLoadSummary?.orders_count||0),unassigned:Number(deliveryLoadSummary?.unassigned_count||0),activeDays:Number(deliveryLoadSummary?.active_days||0)},staleOrderAging:{critical:Number(staleOrderSummary?.critical_count||0),high:Number(staleOrderSummary?.high_count||0),warning:Number(staleOrderSummary?.warning_count||0)},summary:summary||{},statuses:statuses.results||[],products:products.results||[],productPairs:productPairs.results||[],weakProducts:weakProducts.results||[],customers:customers.results||[],customerSummary:customerSummary||{},customerRetention:customerRetention||{},monthly:monthly.results||[],productDemandTrend:productDemandTrend.results||[],flowerSeasonality:flowerSeasonality.results||[],dormantProducts:dormantProducts.results||[],holidayDemand:holidayDemand.results||[],holidayStockPlan:holidayStockPlan.results||[],inventoryLosses:inventoryLosses.results||[],monthlyLosses:monthlyLosses.results||[],supplierLosses:supplierLosses.results||[],supplierLossItems:supplierLossItems.results||[],orderProfitability:orderProfitability.results||[],salesForecast:salesForecast||{},lossSummary:lossSummary||{},lossEfficiency:{...(lossEfficiency||{}),loss_rate:lossRate},daily:daily.results||[],profit:profit||{},untrackedCompletedOrders:untracked?.count||0,untrackedCompletedDetails:untrackedDetails.results||[],productProfit:productProfit.results||[]});
 }
 if(url.pathname==="/api/admin/inventory"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Склад доступен только главному администратору"},403);
  const rows=await env.DB.prepare("SELECT i.*,COALESCE(SUM(b.qty_remaining),0) AS stock_qty,COALESCE(SUM(b.qty_remaining*b.unit_cost),0) AS stock_value,MIN(CASE WHEN b.qty_remaining>0 THEN b.received_at END) AS oldest_batch_at,CASE WHEN NOT EXISTS(SELECT 1 FROM inventory_movements m WHERE m.item_id=i.id AND COALESCE(m.movement_type,'')<>'receipt') AND NOT EXISTS(SELECT 1 FROM inventory_recipes r WHERE r.item_id=i.id) AND NOT EXISTS(SELECT 1 FROM order_item_costs c WHERE c.inventory_item_id=i.id) THEN 1 ELSE 0 END AS can_delete FROM inventory_items i LEFT JOIN inventory_batches b ON b.item_id=i.id GROUP BY i.id ORDER BY i.category,i.name").all();
  const procurementPlan=await env.DB.prepare("WITH usage_30d AS (SELECT item_id,SUM(-qty_delta) AS used_30d FROM inventory_movements WHERE movement_type='consumption' AND qty_delta<0 AND created_at>=datetime('now','-30 days') GROUP BY item_id),pending AS (SELECT r.item_id,SUM(oi.quantity*r.quantity_per_item) AS pending_qty FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN inventory_recipes r ON lower(trim(r.product_name))=lower(trim(oi.product_name)) WHERE o.status NOT IN ('completed','cancelled') GROUP BY r.item_id),stock AS (SELECT i.id,i.name,i.unit,i.min_stock,COALESCE(SUM(b.qty_remaining),0) AS stock_qty,CASE WHEN SUM(b.qty_remaining)>0 THEN SUM(b.qty_remaining*b.unit_cost)/SUM(b.qty_remaining) ELSE COALESCE((SELECT m.unit_cost FROM inventory_movements m WHERE m.item_id=i.id AND m.movement_type='receipt' ORDER BY m.id DESC LIMIT 1),0) END AS avg_unit_cost FROM inventory_items i LEFT JOIN inventory_batches b ON b.item_id=i.id WHERE i.is_active=1 GROUP BY i.id) SELECT s.id,s.name,s.unit,s.min_stock,ROUND(s.stock_qty,2) AS stock_qty,ROUND(COALESCE(u.used_30d,0),2) AS used_30d,ROUND(COALESCE(p.pending_qty,0),2) AS pending_order_qty,ROUND(COALESCE(u.used_30d,0)/30.0,3) AS avg_daily_usage,ROUND(CASE WHEN COALESCE(u.used_30d,0)>0 THEN s.stock_qty/(u.used_30d/30.0) ELSE NULL END,1) AS stock_cover_days,ROUND(MAX(0,MAX(s.min_stock,COALESCE(u.used_30d,0)/30.0*14+COALESCE(p.pending_qty,0))-s.stock_qty),2) AS suggested_purchase_qty,ROUND(MAX(0,MAX(s.min_stock,COALESCE(u.used_30d,0)/30.0*14+COALESCE(p.pending_qty,0))-s.stock_qty)*s.avg_unit_cost,0) AS estimated_purchase_cost,CASE WHEN s.stock_qty<=s.min_stock OR (COALESCE(u.used_30d,0)>0 AND s.stock_qty/(u.used_30d/30.0)<=7) THEN 'Заказать в ближайшее время' WHEN MAX(0,MAX(s.min_stock,COALESCE(u.used_30d,0)/30.0*14+COALESCE(p.pending_qty,0))-s.stock_qty)>0 THEN 'Плановая закупка' ELSE 'Запаса достаточно' END AS recommendation FROM stock s LEFT JOIN usage_30d u ON u.item_id=s.id LEFT JOIN pending p ON p.item_id=s.id ORDER BY CASE WHEN s.stock_qty<=s.min_stock THEN 0 WHEN COALESCE(u.used_30d,0)>0 AND s.stock_qty/(u.used_30d/30.0)<=7 THEN 1 ELSE 2 END,suggested_purchase_qty DESC,s.name LIMIT 100").all();
  const procurementCoverage=await env.DB.prepare("SELECT COUNT(*) AS open_item_lines,COUNT(DISTINCT oi.order_id) AS open_orders,SUM(CASE WHEN EXISTS(SELECT 1 FROM inventory_recipes r WHERE lower(trim(r.product_name))=lower(trim(oi.product_name))) THEN 1 ELSE 0 END) AS matched_item_lines,SUM(CASE WHEN NOT EXISTS(SELECT 1 FROM inventory_recipes r WHERE lower(trim(r.product_name))=lower(trim(oi.product_name))) THEN 1 ELSE 0 END) AS unmatched_item_lines FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status NOT IN ('completed','cancelled')").first();
  const lowStock=await env.DB.prepare("SELECT i.id,i.name,i.unit,i.min_stock,COALESCE(SUM(b.qty_remaining),0) AS stock_qty FROM inventory_items i LEFT JOIN inventory_batches b ON b.item_id=i.id WHERE i.is_active=1 AND i.min_stock>0 GROUP BY i.id HAVING COALESCE(SUM(b.qty_remaining),0)<=i.min_stock ORDER BY (i.min_stock-COALESCE(SUM(b.qty_remaining),0)) DESC,i.name").all();
  const overstock=await env.DB.prepare("WITH usage_30d AS (SELECT item_id,SUM(-qty_delta) AS used_qty FROM inventory_movements WHERE movement_type='consumption' AND qty_delta<0 AND created_at>=datetime('now','-30 days') GROUP BY item_id), stock AS (SELECT i.id,i.name,i.unit,COALESCE(SUM(b.qty_remaining),0) AS stock_qty,COALESCE(SUM(b.qty_remaining*b.unit_cost),0) AS stock_value,CASE WHEN SUM(b.qty_remaining)>0 THEN SUM(b.qty_remaining*b.unit_cost)/SUM(b.qty_remaining) ELSE 0 END AS avg_unit_cost FROM inventory_items i LEFT JOIN inventory_batches b ON b.item_id=i.id WHERE i.is_active=1 GROUP BY i.id) SELECT s.id,s.name,s.unit,ROUND(s.stock_qty,2) AS stock_qty,ROUND(u.used_qty,2) AS used_30d,ROUND(s.stock_qty*30.0/u.used_qty,1) AS stock_cover_days,ROUND(MAX(0,s.stock_qty-u.used_qty),2) AS excess_qty,ROUND(MAX(0,s.stock_qty-u.used_qty)*s.avg_unit_cost,0) AS excess_value FROM stock s JOIN usage_30d u ON u.item_id=s.id WHERE u.used_qty>0 AND s.stock_qty>u.used_qty*1.5 ORDER BY excess_value DESC LIMIT 50").all();
  const flowerAgeRisk=await env.DB.prepare("SELECT b.id AS batch_id,i.name AS item_name,i.unit,b.qty_remaining,b.unit_cost,ROUND(b.qty_remaining*b.unit_cost,2) AS remaining_value,b.supplier,b.received_at,CAST(julianday('now')-julianday(b.received_at) AS INTEGER) AS age_days,CASE WHEN julianday('now')-julianday(b.received_at)>=7 THEN 'Проверить в первую очередь' WHEN julianday('now')-julianday(b.received_at)>=3 THEN 'Проверить сегодня' ELSE 'Свежая партия' END AS attention_level FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id WHERE b.qty_remaining>0 AND i.category='flowers' ORDER BY age_days DESC,remaining_value DESC LIMIT 100").all();
  const flowerAgeSummary=await env.DB.prepare("SELECT COUNT(*) AS batch_count,COALESCE(SUM(b.qty_remaining*b.unit_cost),0) AS stock_value,COALESCE(SUM(CASE WHEN julianday('now')-julianday(b.received_at)>=3 THEN b.qty_remaining*b.unit_cost ELSE 0 END),0) AS aged_value,COALESCE(SUM(CASE WHEN julianday('now')-julianday(b.received_at)>=7 THEN b.qty_remaining*b.unit_cost ELSE 0 END),0) AS oldest_value FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id WHERE b.qty_remaining>0 AND i.category='flowers'").first();
  const staleBatches=await env.DB.prepare("SELECT b.id AS batch_id,b.item_id,i.name AS item_name,i.unit,b.qty_remaining,b.unit_cost,b.supplier,b.received_at,CAST(julianday('now')-julianday(b.received_at) AS INTEGER) AS age_days FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id WHERE b.qty_remaining>0 AND b.received_at<=datetime('now','-30 days') ORDER BY b.received_at,b.id LIMIT 50").all();
  const topValue=await env.DB.prepare("SELECT i.id,i.name,i.unit,COALESCE(SUM(b.qty_remaining*b.unit_cost),0) AS stock_value,COALESCE(SUM(b.qty_remaining),0) AS stock_qty FROM inventory_items i JOIN inventory_batches b ON b.item_id=i.id WHERE i.is_active=1 AND b.qty_remaining>0 GROUP BY i.id ORDER BY stock_value DESC LIMIT 10").all();
  const priceHistory=await env.DB.prepare("SELECT i.id AS item_id,i.name AS item_name,i.unit,m.unit_cost,m.qty_delta AS received_qty,m.created_at,b.supplier,b.id AS batch_id,(SELECT m2.unit_cost FROM inventory_movements m2 WHERE m2.item_id=m.item_id AND m2.movement_type='receipt' AND m2.id<m.id ORDER BY m2.id DESC LIMIT 1) AS previous_unit_cost FROM inventory_movements m JOIN inventory_items i ON i.id=m.item_id LEFT JOIN inventory_batches b ON b.id=m.batch_id WHERE m.movement_type='receipt' ORDER BY m.id DESC LIMIT 100").all();
  const priceAlerts=await env.DB.prepare("SELECT i.id AS item_id,i.name AS item_name,i.unit,current.unit_cost AS current_unit_cost,previous.unit_cost AS previous_unit_cost,current.created_at AS received_at,COALESCE(NULLIF(trim(b.supplier),''),'Не указан') AS supplier,ROUND((current.unit_cost-previous.unit_cost)*100.0/previous.unit_cost,1) AS increase_pct,current.unit_cost-previous.unit_cost AS increase_amount FROM inventory_items i JOIN inventory_movements current ON current.id=(SELECT MAX(m.id) FROM inventory_movements m WHERE m.item_id=i.id AND m.movement_type='receipt') JOIN inventory_movements previous ON previous.id=(SELECT MAX(m2.id) FROM inventory_movements m2 WHERE m2.item_id=i.id AND m2.movement_type='receipt' AND m2.id<current.id) LEFT JOIN inventory_batches b ON b.id=current.batch_id WHERE previous.unit_cost>0 AND current.unit_cost>previous.unit_cost*1.10 ORDER BY increase_pct DESC LIMIT 50").all();
  const supplierStats=await env.DB.prepare("SELECT COALESCE(NULLIF(trim(b.supplier),''),'Не указан') AS supplier,COUNT(*) AS receipt_count,COUNT(DISTINCT m.item_id) AS item_count,SUM(m.qty_delta*m.unit_cost) AS purchase_value,MAX(m.created_at) AS last_purchase FROM inventory_movements m LEFT JOIN inventory_batches b ON b.id=m.batch_id WHERE m.movement_type='receipt' GROUP BY CASE WHEN trim(COALESCE(b.supplier,''))='' THEN 'не указан' ELSE lower(trim(b.supplier)) END ORDER BY purchase_value DESC LIMIT 50").all();
  const recipeCostImpact=await env.DB.prepare("SELECT r.product_name,COUNT(*) AS components,COUNT(CASE WHEN latest.unit_cost IS NOT NULL THEN 1 END) AS priced_components,COUNT(CASE WHEN previous.unit_cost IS NOT NULL THEN 1 END) AS previous_priced_components,SUM(r.quantity_per_item*latest.unit_cost) AS current_recipe_cost,SUM(r.quantity_per_item*previous.unit_cost) AS previous_recipe_cost FROM inventory_recipes r LEFT JOIN (SELECT m.item_id,m.unit_cost FROM inventory_movements m WHERE m.movement_type='receipt' AND m.id=(SELECT MAX(m2.id) FROM inventory_movements m2 WHERE m2.item_id=m.item_id AND m2.movement_type='receipt')) latest ON latest.item_id=r.item_id LEFT JOIN (SELECT m.item_id,m.unit_cost FROM inventory_movements m WHERE m.movement_type='receipt' AND m.id=(SELECT MAX(m2.id) FROM inventory_movements m2 WHERE m2.item_id=m.item_id AND m2.movement_type='receipt' AND m2.id<(SELECT MAX(m3.id) FROM inventory_movements m3 WHERE m3.item_id=m.item_id AND m3.movement_type='receipt'))) previous ON previous.item_id=r.item_id GROUP BY r.product_name ORDER BY r.product_name").all();
  const batchReconciliation=await env.DB.prepare("SELECT b.id AS batch_id,i.name AS item_name,i.unit,b.supplier,b.qty_remaining,COALESCE(SUM(m.qty_delta),0) AS ledger_qty,ROUND(b.qty_remaining-COALESCE(SUM(m.qty_delta),0),4) AS difference FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id LEFT JOIN inventory_movements m ON m.batch_id=b.id GROUP BY b.id HAVING ABS(b.qty_remaining-COALESCE(SUM(m.qty_delta),0))>0.0001 ORDER BY ABS(difference) DESC LIMIT 100").all();
  const invalidMovementLinks=await env.DB.prepare("SELECT m.id AS movement_id,m.item_id,i.name AS item_name,m.batch_id,m.movement_type,m.qty_delta,m.created_at,CASE WHEN m.batch_id IS NULL THEN 'Нет привязки к партии' WHEN b.id IS NULL THEN 'Партия не найдена' WHEN b.item_id<>m.item_id THEN 'Позиция движения не совпадает с позицией партии' WHEN m.movement_type='receipt' AND m.qty_delta<=0 THEN 'Поступление должно увеличивать остаток' WHEN m.movement_type IN ('consumption','writeoff') AND m.qty_delta>=0 THEN 'Списание должно уменьшать остаток' WHEN m.movement_type='return' AND m.qty_delta<=0 THEN 'Возврат должен увеличивать остаток' ELSE 'Некорректное движение' END AS problem FROM inventory_movements m LEFT JOIN inventory_batches b ON b.id=m.batch_id LEFT JOIN inventory_items i ON i.id=m.item_id WHERE m.batch_id IS NULL OR b.id IS NULL OR b.item_id<>m.item_id OR (m.movement_type='receipt' AND m.qty_delta<=0) OR (m.movement_type IN ('consumption','writeoff') AND m.qty_delta>=0) OR (m.movement_type='return' AND m.qty_delta<=0) ORDER BY m.id DESC LIMIT 100").all();
  const missingSupplierBatches=await env.DB.prepare("SELECT b.id AS batch_id,i.name AS item_name,i.unit,b.qty_remaining,b.unit_cost,b.received_at FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id WHERE b.qty_remaining>0 AND trim(COALESCE(b.supplier,''))='' ORDER BY b.received_at,b.id LIMIT 100").all();
  const receiptReconciliation=await env.DB.prepare("SELECT b.id AS batch_id,i.name AS item_name,b.qty_received,COALESCE(SUM(CASE WHEN m.movement_type='receipt' THEN m.qty_delta ELSE 0 END),0) AS ledger_receipt_qty FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id LEFT JOIN inventory_movements m ON m.batch_id=b.id GROUP BY b.id HAVING ABS(b.qty_received-COALESCE(SUM(CASE WHEN m.movement_type='receipt' THEN m.qty_delta ELSE 0 END),0))>0.0001 ORDER BY b.id DESC LIMIT 100").all();
  return json({ok:true,items:rows.results||[],lowStock:lowStock.results||[],procurementPlan:procurementPlan.results||[],overstock:overstock.results||[],flowerAgeRisk:flowerAgeRisk.results||[],flowerAgeSummary:flowerAgeSummary||{},staleBatches:staleBatches.results||[],topValue:topValue.results||[],priceHistory:priceHistory.results||[],priceAlerts:priceAlerts.results||[],supplierStats:supplierStats.results||[],recipeCostImpact:recipeCostImpact.results||[],stockAudit:{batchReconciliation:batchReconciliation.results||[],invalidMovementLinks:invalidMovementLinks.results||[],missingSupplierBatches:missingSupplierBatches.results||[],receiptReconciliation:receiptReconciliation.results||[]},procurementCoverage:procurementCoverage||{}});
 }
 if(url.pathname==="/api/admin/inventory/movements"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  const rows=await env.DB.prepare("SELECT m.id,m.batch_id,m.movement_type,m.qty_delta,m.unit_cost,ABS(m.qty_delta*m.unit_cost) AS total_cost,m.note,m.created_at,m.actor_role,m.actor_employee_id,m.actor_name,i.name AS item_name,i.unit,o.public_id AS order_public_id,b.supplier AS supplier FROM inventory_movements m JOIN inventory_items i ON i.id=m.item_id LEFT JOIN inventory_batches b ON b.id=m.batch_id LEFT JOIN orders o ON o.id=m.order_id ORDER BY m.id DESC LIMIT 100").all();
  const summary=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN movement_type='receipt' THEN qty_delta*unit_cost ELSE 0 END),0) AS purchases_value,COALESCE(SUM(CASE WHEN movement_type='consumption' THEN -qty_delta*unit_cost ELSE 0 END),0) AS consumed_cost,COALESCE(SUM(CASE WHEN movement_type='writeoff' THEN -qty_delta*unit_cost ELSE 0 END),0) AS writeoff_cost,COALESCE(SUM(CASE WHEN movement_type='return' THEN qty_delta*unit_cost ELSE 0 END),0) AS returned_value,COALESCE(SUM(CASE WHEN movement_type='consumption' THEN -qty_delta*unit_cost WHEN movement_type='return' THEN -qty_delta*unit_cost ELSE 0 END),0) AS net_consumed_cost,(SELECT COALESCE(SUM(qty_remaining*unit_cost),0) FROM inventory_batches WHERE qty_remaining>0) AS stock_value FROM inventory_movements WHERE created_at>=datetime('now','-30 days')").first();
  return json({ok:true,movements:rows.results||[],last30Days:summary||{}});
 }
 if(url.pathname==="/api/admin/inventory/items"&&request.method==="POST"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const name=text(body.name,120),category=text(body.category,40)||"other",unit=text(body.unit,20)||"шт",minStock=Number(body.minStock??0);
  if(!name||!Number.isFinite(minStock)||minStock<0)return json({ok:false,error:"Проверьте название и минимальный остаток"},400);
  try{await env.DB.prepare("INSERT INTO inventory_items(name,category,unit,min_stock) VALUES(?,?,?,?)").bind(name,category,unit,minStock).run();return json({ok:true,created:true});}
  catch{return json({ok:false,error:"Такая позиция уже есть или данные некорректны"},409);}
 }
 if(url.pathname.startsWith("/api/admin/inventory/items/")&&request.method==="DELETE"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  const itemId=Number(url.pathname.split("/").pop());
  if(!Number.isSafeInteger(itemId)||itemId<1)return json({ok:false,error:"Некорректный номер позиции"},400);
  const results=await env.DB.batch([
   env.DB.prepare("DELETE FROM inventory_movements WHERE item_id=? AND movement_type='receipt' AND NOT EXISTS(SELECT 1 FROM inventory_movements WHERE item_id=? AND COALESCE(movement_type,'')<>'receipt') AND NOT EXISTS(SELECT 1 FROM inventory_recipes WHERE item_id=?) AND NOT EXISTS(SELECT 1 FROM order_item_costs WHERE inventory_item_id=?)").bind(itemId,itemId,itemId,itemId),
   env.DB.prepare("DELETE FROM inventory_batches WHERE item_id=? AND NOT EXISTS(SELECT 1 FROM inventory_movements WHERE item_id=? AND COALESCE(movement_type,'')<>'receipt') AND NOT EXISTS(SELECT 1 FROM inventory_recipes WHERE item_id=?) AND NOT EXISTS(SELECT 1 FROM order_item_costs WHERE inventory_item_id=?)").bind(itemId,itemId,itemId,itemId),
   env.DB.prepare("DELETE FROM inventory_items WHERE id=? AND NOT EXISTS(SELECT 1 FROM inventory_movements WHERE item_id=? AND COALESCE(movement_type,'')<>'receipt') AND NOT EXISTS(SELECT 1 FROM inventory_recipes WHERE item_id=?) AND NOT EXISTS(SELECT 1 FROM order_item_costs WHERE inventory_item_id=?)").bind(itemId,itemId,itemId,itemId)
  ]);
  if((results[2]?.meta?.changes||0)>0)return json({ok:true,deleted:true});
  const item=await env.DB.prepare("SELECT id FROM inventory_items WHERE id=?").bind(itemId).first();
  if(!item)return json({ok:false,error:"Позиция склада не найдена"},404);
  return json({ok:false,error:"Удаление невозможно: позиция уже связана с закупками, движениями, рецептурами или себестоимостью заказов. Используй архивирование."},409);
 }
 if(url.pathname.startsWith("/api/admin/inventory/items/")&&request.method==="PATCH"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const itemId=Number(url.pathname.split("/").pop()),minStock=body.minStock===undefined?undefined:Number(body.minStock),isActive=body.isActive;
  if(!Number.isSafeInteger(itemId)||itemId<1)return json({ok:false,error:"Некорректный номер позиции"},400);
  if(minStock!==undefined&&(!Number.isFinite(minStock)||minStock<0||minStock>100000000))return json({ok:false,error:"Минимальный остаток должен быть неотрицательным числом"},400);
  if(isActive!==undefined&&typeof isActive!=="boolean")return json({ok:false,error:"Некорректный статус позиции"},400);
  if(minStock===undefined&&isActive===undefined)return json({ok:false,error:"Нет изменений для сохранения"},400);
  const item=await env.DB.prepare("SELECT id FROM inventory_items WHERE id=?").bind(itemId).first();
  if(!item)return json({ok:false,error:"Позиция склада не найдена"},404);
  const result=await env.DB.prepare("UPDATE inventory_items SET min_stock=COALESCE(?,min_stock),is_active=COALESCE(?,is_active),updated_at=datetime('now') WHERE id=?").bind(minStock===undefined?null:minStock,isActive===undefined?null:(isActive?1:0),itemId).run();
  return json({ok:true,updated:(result.meta?.changes||0)>0});
 }
 if(url.pathname==="/api/admin/inventory/receipts"&&request.method==="POST"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const itemId=Number(body.itemId),quantity=Number(body.quantity),unitCost=Number(body.unitCost),supplier=text(body.supplier,120),note=text(body.note,500);
  if(!Number.isSafeInteger(itemId)||itemId<1||!Number.isFinite(quantity)||quantity<=0||!validInteger(unitCost))return json({ok:false,error:"Проверьте позицию, количество и закупочную цену"},400);
  const item=await env.DB.prepare("SELECT id FROM inventory_items WHERE id=? AND is_active=1").bind(itemId).first();if(!item)return json({ok:false,error:"Позиция склада не найдена"},404);
  await env.DB.batch([
   env.DB.prepare("INSERT INTO inventory_batches(item_id,qty_received,qty_remaining,unit_cost,supplier,note) VALUES(?,?,?,?,?,?)").bind(itemId,quantity,quantity,unitCost,supplier,note),
   env.DB.prepare("INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,note,actor_role,actor_employee_id,actor_name) SELECT item_id,last_insert_rowid(),'receipt',qty_received,unit_cost,?,'owner',NULL,'Главный администратор' FROM inventory_batches WHERE id=last_insert_rowid()").bind(note||("Поступление от "+(supplier||"поставщика")))
  ]);
  return json({ok:true,received:true});
 }
 if(url.pathname==="/api/admin/inventory/adjustments"&&request.method==="POST"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const itemId=Number(body.itemId),quantity=Number(body.quantity),type=text(body.type,20),note=text(body.note,300);
  if(!Number.isSafeInteger(itemId)||itemId<1||!Number.isFinite(quantity)||quantity<=0||!["return","writeoff"].includes(type))return json({ok:false,error:"Проверьте позицию, количество и тип операции"},400);
  const item=await env.DB.prepare("SELECT id FROM inventory_items WHERE id=? AND is_active=1").bind(itemId).first();
  if(!item)return json({ok:false,error:"Позиция склада не найдена"},404);
  if(type==="return"){
   const orderPublicId=text(body.orderPublicId,40);
   if(!orderPublicId)return json({ok:false,error:"Укажите номер заказа, по которому возвращаете материал"},400);
   const order=await env.DB.prepare("SELECT id,status FROM orders WHERE public_id=?").bind(orderPublicId).first();
   if(!order)return json({ok:false,error:"Заказ не найден"},404);
   if(order.status!=="cancelled")return json({ok:false,error:"Возвращать материалы можно только по отменённому заказу"},409);
   const consumed=await env.DB.prepare("SELECT batch_id,MAX(unit_cost) AS unit_cost,SUM(CASE WHEN movement_type='consumption' THEN -qty_delta WHEN movement_type='return' THEN -qty_delta ELSE 0 END) AS available_qty,MIN(id) AS first_movement FROM inventory_movements WHERE order_id=? AND item_id=? AND batch_id IS NOT NULL AND movement_type IN ('consumption','return') GROUP BY batch_id HAVING available_qty>0 ORDER BY first_movement").bind(order.id,itemId).all();
   const canReturn=(consumed.results||[]).reduce((sum,row)=>sum+Number(row.available_qty),0);
   if(canReturn+1e-8<quantity)return json({ok:false,error:"По этому заказу можно вернуть максимум "+canReturn+" единиц выбранного материала"},409);
   let left=quantity;const statements=[];
   for(const row of consumed.results||[]){if(left<=1e-8)break;const qty=Math.min(left,Number(row.available_qty));left-=qty;
    statements.push(env.DB.prepare("INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id,note,actor_role,actor_employee_id,actor_name) VALUES(?,?,'return',?,?,?,?, 'owner',NULL,'Главный администратор')").bind(itemId,row.batch_id,qty,row.unit_cost,order.id,note||"Возврат пригодного материала по заказу "+orderPublicId));
   }
   statements.push(env.DB.prepare("UPDATE inventory_order_deductions SET deduction_status=CASE WHEN NOT EXISTS (SELECT 1 FROM inventory_movements m WHERE m.order_id=? AND m.batch_id IS NOT NULL AND m.movement_type IN ('consumption','return') GROUP BY m.batch_id HAVING SUM(CASE WHEN m.movement_type='consumption' THEN -m.qty_delta WHEN m.movement_type='return' THEN -m.qty_delta ELSE 0 END)>0.00000001) THEN 'returned' ELSE 'partial' END,updated_at=datetime('now') WHERE order_id=?").bind(order.id,order.id));
   statements.push(env.DB.prepare("INSERT INTO order_events(order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES(?,'inventory_return',?,?,?,?)").bind(order.id,"Возвращено материала: "+quantity+" ед. · "+(note||"Пригодный материал"),session.role,session.employeeId,session.name));
   await env.DB.batch(statements);
   return json({ok:true,returned:true});
  }
  const lossReason=text(body.lossReason,30);
  const allowedLossReasons=["spoilage","damaged","expired","quality","other"];
  if(!allowedLossReasons.includes(lossReason))return json({ok:false,error:"Выберите причину списания"},400);
  const lossLabels={spoilage:"порча",damaged:"повреждение",expired:"срок хранения",quality:"качество",other:"другое"};
  const lossNote="LOSS:"+lossReason+"|"+(note||"Ручное списание") ;
  const batches=await env.DB.prepare("SELECT id,qty_remaining,unit_cost FROM inventory_batches WHERE item_id=? AND qty_remaining>0 ORDER BY received_at,id").bind(itemId).all();
  const available=(batches.results||[]).reduce((sum,b)=>sum+Number(b.qty_remaining),0);
  if(available+1e-8<quantity)return json({ok:false,error:"Нельзя списать больше остатка. Доступно: "+available},409);
  let left=quantity;const statements=[];
  for(const batch of batches.results||[]){
   if(left<=1e-8)break;
   const take=Math.min(left,Number(batch.qty_remaining));left-=take;
   statements.push(env.DB.prepare("INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,note,actor_role,actor_employee_id,actor_name) VALUES(?,?,'writeoff',?,?,?,'owner',NULL,'Главный администратор')").bind(itemId,batch.id,-take,batch.unit_cost,lossNote));
  }
  await env.DB.batch(statements);
  return json({ok:true,writtenOff:true});
 }
 if(url.pathname==="/api/admin/inventory/recipes"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  const rows=await env.DB.prepare("SELECT r.id,r.product_name,r.item_id,r.quantity_per_item,i.name AS item_name,i.unit FROM inventory_recipes r JOIN inventory_items i ON i.id=r.item_id ORDER BY r.product_name,i.name").all();
  return json({ok:true,recipes:rows.results||[]});
 }
 const recipeDeleteMatch=url.pathname.match(/^\/api\/admin\/inventory\/recipes\/(\d+)$/);
 if(recipeDeleteMatch&&request.method==="DELETE"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  const recipeId=Number(recipeDeleteMatch[1]);
  if(!Number.isSafeInteger(recipeId)||recipeId<1)return json({ok:false,error:"Некорректная рецептура"},400);
  const result=await env.DB.prepare("DELETE FROM inventory_recipes WHERE id=?").bind(recipeId).run();
  if(!result.meta?.changes)return json({ok:false,error:"Рецептура не найдена"},404);
  return json({ok:true,deleted:true});
 }
 if(url.pathname==="/api/admin/inventory/recipes"&&request.method==="POST"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const productName=text(body.productName,200).replace(/\s+/g," "),itemId=Number(body.itemId),quantity=Number(body.quantity);
  if(!productName||!Number.isSafeInteger(itemId)||itemId<1||!Number.isFinite(quantity)||quantity<=0)return json({ok:false,error:"Проверьте товар, материал и расход"},400);
  try{await env.DB.prepare("INSERT INTO inventory_recipes(product_name,item_id,quantity_per_item) VALUES(?,?,?) ON CONFLICT(product_name,item_id) DO UPDATE SET quantity_per_item=excluded.quantity_per_item").bind(productName,itemId,quantity).run();return json({ok:true,saved:true});}
  catch{return json({ok:false,error:"Не удалось сохранить состав товара"},500);}
 }

 if(url.pathname==="/api/admin/employees"&&request.method==="GET"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  const rows=await env.DB.prepare("SELECT id,name,username,is_active,duty_date,created_at FROM employees ORDER BY is_active DESC,name COLLATE NOCASE").all();
  return json({ok:true,employees:(rows.results||[]).map(e=>({...e,onDuty:e.duty_date===today}))});
 }
 if(url.pathname==="/api/admin/employees"&&request.method==="POST"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const name=text(body.name,100),username=text(body.username,50).toLowerCase(),password=text(body.password,200);
  if(!name||!/^[a-z0-9._-]{3,50}$/.test(username)||password.length<6)return json({ok:false,error:"Имя обязательно, логин: 3–50 символов (латиница/цифры/._-), пароль — минимум 6 символов"},400);
  try{const hash=await makePasswordHash(password);await env.DB.prepare("INSERT INTO employees (name,username,password_hash) VALUES (?,?,?)").bind(name,username,hash).run();return json({ok:true,created:true});}
  catch(error){const message=String(error?.message||"");if(/UNIQUE constraint failed:\s*employees\.username/i.test(message))return json({ok:false,error:"Такой логин уже занят. Попробуй другой логин."},409);return json({ok:false,error:"Ошибка базы данных при создании сотрудника: "+(message||"неизвестная ошибка").slice(0,180)},500);}
 }
 const employeeMatch=url.pathname.match(/^\/api\/admin\/employees\/(\d+)$/);
 if(employeeMatch&&request.method==="DELETE"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  const id=Number(employeeMatch[1]);const employee=await env.DB.prepare("SELECT id,name FROM employees WHERE id=?").bind(id).first();if(!employee)return json({ok:false,error:"Сотрудник не найден"},404);
  await env.DB.batch([
   env.DB.prepare("INSERT INTO order_events (order_id,event_type,description,actor_role,actor_employee_id,actor_name) SELECT id,'assigned',?,'owner',NULL,? FROM orders WHERE assigned_employee_id=?").bind("Ответственный снят: сотрудник удалён ("+employee.name+")",session.name,id),
   env.DB.prepare("UPDATE orders SET assigned_employee_id=NULL,assigned_to='',updated_at=datetime('now') WHERE assigned_employee_id=?").bind(id),
   env.DB.prepare("DELETE FROM employees WHERE id=?").bind(id)
  ]);
  return json({ok:true,deleted:true});
 }
 if(employeeMatch&&request.method==="PATCH"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const id=Number(employeeMatch[1]);const employee=await env.DB.prepare("SELECT id FROM employees WHERE id=?").bind(id).first();if(!employee)return json({ok:false,error:"Сотрудник не найден"},404);
  if(typeof body.onDuty==="boolean"){await env.DB.prepare("UPDATE employees SET duty_date=?,updated_at=datetime('now') WHERE id=?").bind(body.onDuty?today:"",id).run();return json({ok:true,onDuty:body.onDuty});}
  if(typeof body.active==="boolean"){await env.DB.prepare("UPDATE employees SET is_active=?,updated_at=datetime('now') WHERE id=?").bind(body.active?1:0,id).run();return json({ok:true,active:body.active});}
  if(body.name!==undefined){const name=text(body.name,100);if(!name)return json({ok:false,error:"Имя не может быть пустым"},400);await env.DB.prepare("UPDATE employees SET name=?,updated_at=datetime('now') WHERE id=?").bind(name,id).run();return json({ok:true});}
  if(body.password!==undefined){const password=text(body.password,200);if(password.length<6)return json({ok:false,error:"Новый пароль должен быть не короче 6 символов"},400);const hash=await makePasswordHash(password);await env.DB.prepare("UPDATE employees SET password_hash=?,updated_at=datetime('now') WHERE id=?").bind(hash,id).run();return json({ok:true});}
  return json({ok:false,error:"Нет изменений"},400);
 }
 if(url.pathname==="/api/admin/orders"&&request.method==="GET"){
  const status=text(url.searchParams.get("status"),30),query=text(url.searchParams.get("q"),100),limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit"))||50)),clauses=[],params=[];
  if(role!=="owner"&&!session.onDuty){clauses.push("assigned_employee_id=?");params.push(session.employeeId);}
  if(status&&status!=="all"){clauses.push("status=?");params.push(status);}
  if(query){clauses.push("(public_id LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR recipient_phone LIKE ?)");const pat="%"+query.replace(/[\\%_]/g,"\\$&")+"%";params.push(pat,pat,pat,pat);}
  const where=clauses.length?" WHERE "+clauses.join(" AND "):"";
  const rows=await env.DB.prepare("SELECT * FROM orders"+where+" ORDER BY id DESC LIMIT ?").bind(...params,limit).all();return json({ok:true,orders:rows.results||[]});
 }
 const detailMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)$/);
 if(detailMatch&&request.method==="GET"){
  const order=await env.DB.prepare("SELECT * FROM orders WHERE public_id=?").bind(detailMatch[1]).first();if(!order)return json({ok:false,error:"Заявка не найдена"},404);if(!(await canAccessOrder(env,session,order)))return json({ok:false,error:"Эта заявка вам не назначена"},403);
  const items=await env.DB.prepare("SELECT * FROM order_items WHERE order_id=? ORDER BY id").bind(order.id).all(),events=await env.DB.prepare("SELECT * FROM order_events WHERE order_id=? ORDER BY id DESC").bind(order.id).all(),directCosts=await env.DB.prepare("SELECT packaging_cost,other_cost,note FROM order_direct_costs WHERE order_id=?").bind(order.id).first();return json({ok:true,order,items:items.results||[],events:events.results||[],directCosts:directCosts||{packaging_cost:0,other_cost:0,note:""}});
 }
const directCostsMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/direct-costs$/);
 if(directCostsMatch&&request.method==="PUT"){
  if(role!=="owner")return json({ok:false,error:"Недостаточно прав"},403);
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const packagingCost=Number(body.packagingCost),otherCost=Number(body.otherCost),note=text(body.note,500);
  if(!Number.isSafeInteger(packagingCost)||packagingCost<0||packagingCost>10000000||!Number.isSafeInteger(otherCost)||otherCost<0||otherCost>10000000)return json({ok:false,error:"Расходы должны быть целыми неотрицательными суммами до 10 000 000 ₽"},400);
  const order=await env.DB.prepare("SELECT id,assigned_employee_id FROM orders WHERE public_id=?").bind(directCostsMatch[1]).first();
  if(!order)return json({ok:false,error:"Заявка не найдена"},404);
  if(!(await canAccessOrder(env,session,order)))return json({ok:false,error:"Эта заявка вам не назначена"},403);
  const previous=await env.DB.prepare("SELECT packaging_cost,other_cost FROM order_direct_costs WHERE order_id=?").bind(order.id).first();
  const oldPackaging=Number(previous?.packaging_cost||0),oldOther=Number(previous?.other_cost||0);
  const statements=[
   env.DB.prepare("INSERT INTO order_direct_costs(order_id,packaging_cost,other_cost,note,updated_at) VALUES(?,?,?,?,datetime('now')) ON CONFLICT(order_id) DO UPDATE SET packaging_cost=excluded.packaging_cost,other_cost=excluded.other_cost,note=excluded.note,updated_at=datetime('now')").bind(order.id,packagingCost,otherCost,note),
   env.DB.prepare("INSERT INTO order_events(order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES(?,'direct_costs_changed',?,?,?,?)").bind(order.id,"Прямые расходы: упаковка "+oldPackaging+" → "+packagingCost+" ₽; прочие "+oldOther+" → "+otherCost+" ₽",session.role,session.employeeId,session.name)
  ];
  await env.DB.batch(statements);
  return json({ok:true,saved:true});
 }
 const itemsMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/items$/);
 if(itemsMatch&&request.method==="POST"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const productName=text(body.productName,200),quantity=Number(body.quantity),unitPrice=Number(body.unitPrice);
  if(!productName||!Number.isSafeInteger(quantity)||quantity<1||quantity>1000||!Number.isSafeInteger(unitPrice)||unitPrice<1||unitPrice>10000000)return json({ok:false,error:"Проверьте название, количество и цену за единицу"},400);
  const lineTotal=quantity*unitPrice;if(!Number.isSafeInteger(lineTotal)||lineTotal>100000000)return json({ok:false,error:"Сумма позиции слишком велика"},400);
  const order=await env.DB.prepare("SELECT id,status,total_amount,assigned_employee_id FROM orders WHERE public_id=?").bind(itemsMatch[1]).first();
  if(!order)return json({ok:false,error:"Заявка не найдена"},404);
  if(!(await canAccessOrder(env,session,order)))return json({ok:false,error:"Эта заявка вам не назначена"},403);
  if(!["new","accepted"].includes(order.status))return json({ok:false,error:"Состав можно менять только до начала работы"},409);
  const deducted=await env.DB.prepare("SELECT id FROM inventory_order_deductions WHERE order_id=?").bind(order.id).first();
  if(deducted)return json({ok:false,error:"По заказу уже списаны материалы. Состав менять нельзя."},409);
  await env.DB.batch([
   env.DB.prepare("INSERT INTO order_items(order_id,product_name,quantity,unit_price,line_total,source,price_confirmed) VALUES(?,?,?,?,?,'admin',1)").bind(order.id,productName,quantity,unitPrice,lineTotal),
   env.DB.prepare("UPDATE orders SET total_amount=total_amount+?,updated_at=datetime('now') WHERE id=?").bind(lineTotal,order.id),
   env.DB.prepare("INSERT INTO order_events(order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES(?,'item_added',?,?,?,?)").bind(order.id,"Добавлена позиция: "+productName+" × "+quantity+" · "+lineTotal+" ₽",session.role,session.employeeId,session.name)
  ]);
  return json({ok:true,added:true,lineTotal});
 }
 const priceMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/items\/(\d+)$/);
 if(priceMatch&&request.method==="PATCH"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const unitPrice=Number(body.unitPrice);
  if(!Number.isSafeInteger(unitPrice)||unitPrice<1||unitPrice>10000000)return json({ok:false,error:"Укажите цену за единицу больше нуля"},400);
  const order=await env.DB.prepare("SELECT id,status,assigned_employee_id FROM orders WHERE public_id=?").bind(priceMatch[1]).first();
  if(!order)return json({ok:false,error:"Заказ не найден"},404);
  if(!(await canAccessOrder(env,session,order)))return json({ok:false,error:"Эта заявка вам не назначена"},403);
  if(!["new","accepted"].includes(order.status))return json({ok:false,error:"Цена фиксируется до начала работы"},409);
  const item=await env.DB.prepare("SELECT id,quantity,line_total,source,price_confirmed FROM order_items WHERE id=? AND order_id=?").bind(Number(priceMatch[2]),order.id).first();
  if(!item||item.source!=="comment"||Number(item.price_confirmed)!==0)return json({ok:false,error:"Позиция не ожидает подтверждения цены"},404);
  const lineTotal=Number(item.quantity)*unitPrice;
  if(!Number.isSafeInteger(lineTotal)||lineTotal>100000000)return json({ok:false,error:"Сумма позиции слишком велика"},400);
  await env.DB.batch([
   env.DB.prepare("UPDATE order_items SET unit_price=?,line_total=?,price_confirmed=1 WHERE id=? AND order_id=?").bind(unitPrice,lineTotal,item.id,order.id),
   env.DB.prepare("UPDATE orders SET total_amount=total_amount+?,updated_at=datetime('now') WHERE id=?").bind(lineTotal-Number(item.line_total||0),order.id),
   env.DB.prepare("INSERT INTO order_events(order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES(?,'price_confirmed',?,?,?,?)").bind(order.id,"Подтверждена цена позиции: "+item.quantity+" × "+unitPrice+" ₽ = "+lineTotal+" ₽",session.role,session.employeeId,session.name)
  ]);
  return json({ok:true,confirmed:true,lineTotal});
 }
 const reviewMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/review-comment$/);
 if(reviewMatch&&request.method==="PATCH"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  const order=await env.DB.prepare("SELECT id,status,assigned_employee_id,comment_parse_status FROM orders WHERE public_id=?").bind(reviewMatch[1]).first();
  if(!order)return json({ok:false,error:"Заказ не найден"},404);
  if(!(await canAccessOrder(env,session,order)))return json({ok:false,error:"Эта заявка вам не назначена"},403);
  if(!["new","accepted"].includes(order.status)||order.comment_parse_status!=="manual_review")return json({ok:false,error:"Ручная проверка сейчас недоступна"},409);
  await env.DB.batch([
   env.DB.prepare("UPDATE orders SET comment_parse_status='reviewed',updated_at=datetime('now') WHERE id=?").bind(order.id),
   env.DB.prepare("INSERT INTO order_events(order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES(?,'comment_reviewed',?,?,?,?)").bind(order.id,session.name+" отметил комментарий как проверенный",session.role,session.employeeId,session.name)
  ]);
  return json({ok:true,reviewed:true});
 }
 const contactMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/contacts$/);
 if(contactMatch&&request.method==="POST"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const type=text(body.contactType,30),note=text(body.note,2000);if(!["call","message","meeting","other"].includes(type)||!note)return json({ok:false,error:"Укажите тип контакта и результат общения"},400);
  const order=await env.DB.prepare("SELECT id,assigned_employee_id FROM orders WHERE public_id=?").bind(contactMatch[1]).first();if(!order)return json({ok:false,error:"Заявка не найдена"},404);if(!(await canAccessOrder(env,session,order)))return json({ok:false,error:"Эта заявка вам не назначена"},403);
  const labels={call:"Звонок",message:"Сообщение",meeting:"Встреча",other:"Другое"};await env.DB.prepare("INSERT INTO order_events (order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES (?,'contact',?,?,?,?)").bind(order.id,session.name+" · "+labels[type]+": "+note,session.role,session.employeeId,session.name).run();return json({ok:true,saved:true});
 }
 const deleteMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)$/);
 if(deleteMatch&&request.method==="DELETE"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);if(role!=="owner")return json({ok:false,error:"Недостаточно прав для удаления"},403);
  const order=await env.DB.prepare("SELECT id FROM orders WHERE public_id=?").bind(deleteMatch[1]).first();if(!order)return json({ok:false,error:"Заявка не найдена"},404);
  const inventoryLinked=await env.DB.prepare("SELECT 1 AS found FROM inventory_order_deductions WHERE order_id=? UNION ALL SELECT 1 AS found FROM inventory_movements WHERE order_id=? LIMIT 1").bind(order.id,order.id).first();
  if(inventoryLinked)return json({ok:false,error:"Нельзя удалить заказ, по которому уже были складские операции. Оставьте его в истории для сохранения учёта остатков и себестоимости."},409);
  await env.DB.batch([env.DB.prepare("DELETE FROM order_items WHERE order_id=?").bind(order.id),env.DB.prepare("DELETE FROM order_events WHERE order_id=?").bind(order.id),env.DB.prepare("DELETE FROM orders WHERE id=?").bind(order.id)]);return json({ok:true,deleted:true});
 }
 const assignMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/assign$/);
 if(assignMatch&&request.method==="PATCH"){
  if(role!=="owner")return json({ok:false,error:"Назначать сотрудников может только главный администратор"},403);if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);
  let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}const employeeId=body.employeeId===null||body.employeeId===""?null:Number(body.employeeId);
  if(employeeId!==null&&(!Number.isSafeInteger(employeeId)||employeeId<1))return json({ok:false,error:"Некорректный сотрудник"},400);
  const order=await env.DB.prepare("SELECT id FROM orders WHERE public_id=?").bind(assignMatch[1]).first();if(!order)return json({ok:false,error:"Заявка не найдена"},404);
  let name="";if(employeeId!==null){const employee=await env.DB.prepare("SELECT name,is_active FROM employees WHERE id=?").bind(employeeId).first();if(!employee||!employee.is_active)return json({ok:false,error:"Сотрудник не найден или отключён"},400);name=employee.name;}
  await env.DB.prepare("UPDATE orders SET assigned_employee_id=?,assigned_to=?,updated_at=datetime('now') WHERE id=?").bind(employeeId,name,order.id).run();
  await env.DB.prepare("INSERT INTO order_events (order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES (?,'assigned',?,'owner',NULL,?)").bind(order.id,name?"Ответственный назначен: "+name:"Ответственный снят",session.name).run();return json({ok:true,assignedTo:name,employeeId});
 }
 const statusMatch=url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/status$/);
 if(statusMatch&&request.method==="PATCH"){
  if(!sameOrigin(request,url))return json({ok:false,error:"Origin not allowed"},403);let body;try{body=await request.json();}catch{return json({ok:false,error:"Invalid JSON"},400);}
  const allowed=["new","accepted","in_progress","completed","cancelled"];if(!allowed.includes(body.status))return json({ok:false,error:"Недопустимый статус"},400);
  const order=await env.DB.prepare("SELECT id,status,assigned_employee_id,order_description,total_amount,comment_parse_status FROM orders WHERE public_id=?").bind(statusMatch[1]).first();if(!order)return json({ok:false,error:"Заявка не найдена"},404);if(!(await canAccessOrder(env,session,order)))return json({ok:false,error:"Эта заявка вам не назначена"},403);
  const allowedTransitions={new:["accepted","cancelled"],accepted:["in_progress","cancelled"],in_progress:["completed","cancelled"],completed:[],cancelled:[]};
  if(body.status!==order.status&&!(allowedTransitions[order.status]||[]).includes(body.status))return json({ok:false,error:"Недопустимый переход статуса. Разрешено: новый → принят → в работе → завершён; отмена — до начала работы."},409);
  if(body.status===order.status)return json({ok:true,updated:false});
  if(body.status==="in_progress"&&order.comment_parse_status==="manual_review")return json({ok:false,error:"Сначала проверьте комментарий клиента."},409);
  if(body.status==="in_progress"){const pending=await env.DB.prepare("SELECT product_name FROM order_items WHERE order_id=? AND price_confirmed=0 LIMIT 1").bind(order.id).first();if(pending)return json({ok:false,error:"Сначала подтвердите цену позиции: "+pending.product_name},409);}
  if(body.status==="in_progress"&&order.status!=="in_progress"){
   const already=await env.DB.prepare("SELECT id FROM inventory_order_deductions WHERE order_id=?").bind(order.id).first();
   if(!already){
    const lines=await env.DB.prepare("SELECT id,product_name,quantity FROM order_items WHERE order_id=? ORDER BY id").bind(order.id).all();
    if(!(lines.results||[]).length){
     return json({ok:false,error:"В заказе нет товарных позиций. Добавьте конкретные товары и их количество в карточке заказа."},409);
    }
    const planned=[],missing=[];
    for(const line of lines.results||[]){
     const recipe=await env.DB.prepare("SELECT r.item_id,r.quantity_per_item,i.name AS item_name,i.unit FROM inventory_recipes r JOIN inventory_items i ON i.id=r.item_id WHERE lower(trim(r.product_name))=lower(trim(?))").bind(line.product_name).all();
     if(!recipe.results?.length){missing.push(line.product_name);continue;}
     for(const part of recipe.results)planned.push({lineId:line.id,productName:line.product_name,itemId:part.item_id,itemName:part.item_name,unit:part.unit,needed:Number(part.quantity_per_item)*Number(line.quantity)});
    }
    if(missing.length)return json({ok:false,error:"Нельзя перевести заказ в работу: не настроена рецептура для позиции(й): "+[...new Set(missing)].join(", ")+". Сначала добавьте состав в разделе «Склад»."},409);
    const statements=[];
    const byItem=new Map();
    for(const p of planned){if(!byItem.has(p.itemId))byItem.set(p.itemId,[]);byItem.get(p.itemId).push(p);}
    for(const [itemId,parts] of byItem){
     const totalNeeded=parts.reduce((sum,p)=>sum+p.needed,0);
     let left=totalNeeded,totalCost=0;
     const first=parts[0];
     const batches=await env.DB.prepare("SELECT id,qty_remaining,unit_cost FROM inventory_batches WHERE item_id=? AND qty_remaining>0 ORDER BY received_at,id").bind(itemId).all();
     const available=(batches.results||[]).reduce((sum,b)=>sum+Number(b.qty_remaining),0);
     if(available+1e-8<left)return json({ok:false,error:"Недостаточно остатка: "+first.itemName+". Нужно "+totalNeeded+" "+first.unit+", доступно "+available+" "+first.unit+"."},409);
     
     for(const batch of batches.results||[]){
      if(left<=1e-8)break;
      const take=Math.min(left,Number(batch.qty_remaining));left-=take;totalCost+=take*Number(batch.unit_cost);
      statements.push(env.DB.prepare("INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id,note,actor_role,actor_employee_id,actor_name) VALUES(?,?,'consumption',?,?,?,?,?,?,?)").bind(itemId,batch.id,-take,batch.unit_cost,order.id,"Списание по заказу "+statusMatch[1],session.role,session.employeeId,session.name));
     }
     let allocatedCost=0;
     for(let index=0;index<parts.length;index++){
      const p=parts[index];
      const lineCost=index===parts.length-1?Math.round(totalCost)-allocatedCost:Math.floor(totalCost*(p.needed/totalNeeded));
      allocatedCost+=lineCost;
      statements.push(env.DB.prepare("INSERT INTO order_item_costs(order_item_id,inventory_item_id,quantity,unit_cost,total_cost) VALUES(?,?,?,?,?) ON CONFLICT(order_item_id,inventory_item_id) DO UPDATE SET quantity=excluded.quantity,unit_cost=excluded.unit_cost,total_cost=excluded.total_cost").bind(p.lineId,itemId,p.needed,Math.round(lineCost/p.needed),lineCost));
     }
    }
    statements.push(env.DB.prepare("INSERT INTO inventory_order_deductions(order_id,deduction_status) VALUES(?,'deducted')").bind(order.id));
    if(statements.length)await env.DB.batch(statements);
   }
  }
  await env.DB.batch([
   env.DB.prepare("UPDATE orders SET status=?,updated_at=datetime('now') WHERE id=?").bind(body.status,order.id),
   env.DB.prepare("INSERT INTO order_events (order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES (?,'status_changed',?,?,?,?)").bind(order.id,session.name+" изменил статус: "+order.status+" → "+body.status,session.role,session.employeeId,session.name)
  ]);
  return json({ok:true,updated:true});
 }
 return json({ok:false,error:"Not found"},404);
}

async function handleRequest(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/.git" || url.pathname.startsWith("/.git/")) {
      return new Response(null, {
        status: 404,
        headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" }
      });
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "buketariy-api", databaseConfigured: Boolean(env.DB) });
    }

    if (url.pathname.startsWith("/api/admin/")) {
      return adminRoute(request, env, url);
    }

    const channelMatch = url.pathname.match(/^\/api\/orders\/(BK-[A-Z0-9]+)\/channel$/);
    if (channelMatch && request.method === "PATCH") {
      if (!sameOrigin(request, url)) return json({ ok: false, error: "Origin not allowed" }, 403);
      if (!env.DB) return json({ ok: false, error: "Database binding DB is not configured" }, 503);
      let update;
      try { update = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
      if (!["telegram", "max"].includes(update.channel)) {
        return json({ ok: false, error: "Invalid channel" }, 400);
      }
      try {
        const order = await env.DB.prepare("SELECT id FROM orders WHERE public_id = ?")
          .bind(channelMatch[1]).first();
        if (!order) return json({ ok: false, error: "Order not found" }, 404);
        await env.DB.prepare("UPDATE orders SET channel = ?, updated_at = datetime('now') WHERE id = ?")
          .bind(update.channel, order.id).run();
        await env.DB.prepare("INSERT INTO order_events (order_id, event_type, description, actor_role, actor_employee_id, actor_name) VALUES (?, 'channel_selected', ?, 'customer', NULL, 'Клиент')")
          .bind(order.id, "Клиент выбрал канал: " + update.channel).run();
        return json({ ok: true, updated: true });
      } catch {
        return json({ ok: false, error: "Could not update order channel" }, 500);
      }
    }

    if (url.pathname !== "/api/orders") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ ok: false, error: "Method not allowed" }, 405);
    }

    if (!sameOrigin(request, url)) {
      return json({ ok: false, error: "Origin not allowed" }, 403);
    }

    if (!env.DB) {
      return json({ ok: false, error: "Database binding DB is not configured" }, 503);
    }
    if (env.PUBLIC_ORDER_INTAKE_ENABLED !== "true") {
      return json({ ok: false, error: "Приём заявок временно отключён до завершения настройки и проверки безопасности." }, 503);
    }

    const contentType = request.headers.get("Content-Type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return json({ ok: false, error: "Expected application/json" }, 415);
    }

    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 32000) {
      return json({ ok: false, error: "Request too large" }, 413);
    }

    let rawBody,body;
    try {
      rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).length > 32000) return json({ ok: false, error: "Request too large" }, 413);
      body = JSON.parse(rawBody);
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400);
    }

    if (body.website) return json({ ok: true, discarded: true }, 200);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const ipDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
    const ipHash = Array.from(new Uint8Array(ipDigest), byte => byte.toString(16).padStart(2, "0")).join("");
    const rateWindow = Math.floor(Date.now() / 60000);
    const rateResult = await env.DB.prepare("INSERT INTO public_order_rate_limits(ip_hash,window_minute,request_count) VALUES(?,?,1) ON CONFLICT(ip_hash,window_minute) DO UPDATE SET request_count=request_count+1 WHERE request_count<5").bind(ipHash, rateWindow).run();
    if (!rateResult.meta?.changes) return json({ ok: false, error: "Слишком много попыток. Подождите минуту и попробуйте снова." }, 429);
    await env.DB.prepare("DELETE FROM public_order_rate_limits WHERE window_minute<?").bind(rateWindow - 2).run();

    if (!env.TURNSTILE_SECRET_KEY) return json({ ok: false, error: "Защита от автоматических заявок ещё не настроена" }, 503);
    const turnstileToken = text(body.turnstileToken, 2048);
    if (!turnstileToken) return json({ ok: false, error: "Подтвердите проверку безопасности" }, 403);
    let turnstileResult;
    try {
      const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: turnstileToken, remoteip: request.headers.get("CF-Connecting-IP") || "" })
      });
      turnstileResult = await verifyResponse.json();
    } catch {
      return json({ ok: false, error: "Не удалось проверить защиту. Попробуйте ещё раз." }, 502);
    }
    if (!turnstileResult?.success || (turnstileResult.hostname && turnstileResult.hostname !== url.hostname)) {
      return json({ ok: false, error: "Проверка безопасности не пройдена. Обновите проверку и повторите." }, 403);
    }

    if (typeof body.customerName !== "string" || body.customerName.trim().length > 60 ||
        typeof body.deliveryAddress !== "string" || body.deliveryAddress.trim().length > 200 ||
        (body.customerComment != null && (typeof body.customerComment !== "string" || body.customerComment.length > 500))) {
      return json({ ok: false, error: "Имя, адрес или комментарий превышают допустимую длину" }, 400);
    }
    const customerName = text(body.customerName, 60);
    const customerPhoneRaw = text(body.customerPhone, 40);
    const phoneDigits = customerPhoneRaw.replace(/\D/g, "");
    const normalizedPhoneDigits =
      phoneDigits.length === 11 && (phoneDigits[0] === "7" || phoneDigits[0] === "8")
        ? phoneDigits.slice(1)
        : phoneDigits;
    if (normalizedPhoneDigits.length !== 10) {
      return json({ ok: false, error: "Phone number must contain exactly 10 digits after +7" }, 400);
    }
    const customerPhone = "+7" + normalizedPhoneDigits;
    const recipientPhoneRaw = text(body.recipientPhone, 40);
    const recipientDigits = recipientPhoneRaw.replace(/\D/g, "");
    const normalizedRecipientDigits =
      recipientDigits.length === 11 && (recipientDigits[0] === "7" || recipientDigits[0] === "8")
        ? recipientDigits.slice(1)
        : recipientDigits;
    if (recipientPhoneRaw && normalizedRecipientDigits.length !== 10) {
      return json({ ok: false, error: "Recipient phone must contain exactly 10 digits after +7" }, 400);
    }
    const recipientPhone = recipientPhoneRaw ? "+7" + normalizedRecipientDigits : "";
    const orderDescription = text(body.orderDescription, 5000);
    const deliveryAddress = text(body.deliveryAddress, 200);
    const deliveryDate = text(body.deliveryDate, 10);
    const deliveryTime = text(body.deliveryTime, 80);
    const customerComment = text(body.customerComment, 500);
    const allowedDeliveryTimes = ["09:00–12:00", "12:00–15:00", "15:00–18:00", "18:00–21:00", "Точное время напишу в комментарии"];
    const channel = body.channel;
    const idempotencyKey = text(body.idempotencyKey, 100);
    if (idempotencyKey && !/^[A-Za-z0-9-]{16,100}$/.test(idempotencyKey)) return json({ ok: false, error: "Invalid idempotency key" }, 400);
    const items = Array.isArray(body.items) ? body.items : [];

    if (!customerName || customerName.length > 60 || !customerPhone || !orderDescription || !deliveryAddress || deliveryAddress.length > 200 || customerComment.length > 500 || !deliveryDate || !allowedDeliveryTimes.includes(deliveryTime)) {
      return json({ ok: false, error: "Required order fields are missing" }, 400);
    }
    const validDeliveryDate = /^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) && !Number.isNaN(Date.parse(deliveryDate + "T00:00:00Z")) && new Date(deliveryDate + "T00:00:00Z").toISOString().slice(0,10) === deliveryDate;
    if (!validDeliveryDate || deliveryDate < tomskDate()) return json({ ok: false, error: "Delivery date must be a valid current or future date" }, 400);
    if (!["telegram", "max"].includes(channel)) {
      return json({ ok: false, error: "Invalid channel" }, 400);
    }
    if (items.length > 50) return json({ ok: false, error: "Too many order items" }, 400);

    let totalAmount = 0;
    const normalizedItems = [];
    for (const item of items) {
      if (!item || typeof item !== "object" || Array.isArray(item)) return json({ ok: false, error: "Invalid order item" }, 400);
      const productName = text(item.productName, 200);
      const quantity = item.quantity;
      const match = productName.match(/^(.*) \((M|L|15 шт|25 шт)\)$/);
      const unitPrice = match ? CATALOG_PRICES[match[1] + "|" + match[2]] : undefined;
      if (!productName || !validInteger(quantity, 1, 1000) || !validInteger(unitPrice, 1, 10000000)) {
        return json({ ok: false, error: "В корзине есть неизвестный товар или размер. Обновите страницу и соберите заказ заново." }, 400);
      }
      const lineTotal = unitPrice * quantity;
      if (!Number.isSafeInteger(lineTotal) || lineTotal > 100000000 || totalAmount + lineTotal > 100000000) {
        return json({ ok: false, error: "Сумма заказа слишком велика" }, 400);
      }
      totalAmount += lineTotal;
      normalizedItems.push({ productName, quantity, unitPrice, lineTotal, source:"catalog", priceConfirmed:true });
    }

    const freeTextOrder=[...new Set([...(items.length?[]:[orderDescription]),customerComment].map(value=>value.trim()).filter(Boolean))].join("\n");
    const parsedComment=parseFlowerRequests(freeTextOrder);
    if(parsedComment.items.some(item=>item.quantity>1000)||normalizedItems.length+parsedComment.items.length>50){
      return json({ok:false,error:"В заказе не должно быть больше 50 позиций, а количество одной позиции не должно превышать 1000. Уточните состав заказа."},400);
    }
    const commentItems=parsedComment.items.map(item=>({...item,unitPrice:0,lineTotal:0,source:"comment",priceConfirmed:false}));
    normalizedItems.push(...commentItems);
    const commentParseStatus=parsedComment.needsReview?"manual_review":(commentItems.length?"parsed":"not_applicable");
    const publicId = await publicOrderIdForKey(idempotencyKey);
    const existingOrder = await env.DB.prepare("SELECT public_id FROM orders WHERE public_id=?").bind(publicId).first();
    if (existingOrder) return json({ ok: true, publicId, saved: true, duplicate: true, telegramNotified: null }, 200);

    try {
      const statements = [
        env.DB.prepare(`
          INSERT INTO orders (
            public_id, customer_name, customer_phone, delivery_type,
            delivery_address, delivery_date, delivery_time, customer_comment,
            order_description, channel, total_amount, recipient_phone, comment_parse_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          publicId, customerName, customerPhone, text(body.deliveryType, 40) || "delivery",
          deliveryAddress, deliveryDate, deliveryTime, customerComment,
          orderDescription, channel, totalAmount, recipientPhone, commentParseStatus
        )
      ];

      for (const item of normalizedItems) {
        statements.push(env.DB.prepare(`
          INSERT INTO order_items (order_id, product_name, quantity, unit_price, line_total, source, price_confirmed)
          SELECT id, ?, ?, ?, ?, ?, ? FROM orders WHERE public_id = ?
        `).bind(item.productName, item.quantity, item.unitPrice, item.lineTotal, item.source, item.priceConfirmed ? 1 : 0, publicId));
      }

      statements.push(env.DB.prepare(`
        INSERT INTO order_events (order_id, event_type, description)
        SELECT id, 'created', 'Заявка сохранена через сайт' FROM orders WHERE public_id = ?
      `).bind(publicId));

      if(commentItems.length||parsedComment.needsReview){
        const description=commentItems.length?'Из текста заявки распознаны позиции: '+commentItems.map(x=>x.productName+' × '+x.quantity).join(', ')+'. Цены требуют подтверждения.':'Текст заявки содержит нераспознанные детали состава, требуется ручная проверка.';
        statements.push(env.DB.prepare("INSERT INTO order_events(order_id,event_type,description) SELECT id,'comment_parsed',? FROM orders WHERE public_id=?").bind(description,publicId));
      }

      await env.DB.batch(statements);

      const telegramNotified = await notifyTelegramOrder(env, {
        publicId, customerName, customerPhone, recipientPhone, orderDescription,
        deliveryAddress, deliveryDate, deliveryTime, customerComment, channel,
        totalAmount, items: normalizedItems, hasUnpricedItems: commentItems.length > 0
      });

      return json({ ok: true, publicId, saved: true, telegramNotified }, 201);
    } catch (error) {
      if (idempotencyKey) {
        try {
          const existing = await env.DB.prepare("SELECT public_id FROM orders WHERE public_id=?").bind(publicId).first();
          if (existing) return json({ ok: true, publicId, saved: true, duplicate: true, telegramNotified: null }, 200);
        } catch {}
      }
      console.error("Order creation transaction failed", { message: String(error?.message || error).slice(0, 300) });
      return json({ ok: false, error: "Could not save order" }, 500);
    }
  }

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Content-Security-Policy-Report-Only", "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; img-src 'self' data: https:; font-src 'self' data: https:; style-src 'self' 'unsafe-inline' https:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    try {
      return withSecurityHeaders(await handleRequest(request, env));
    } catch (error) {
      console.error("Unhandled Worker request error", { message: String(error?.message || error).slice(0, 250) });
      return withSecurityHeaders(json({ ok: false, error: "Internal server error" }, 500));
    }
  }
};

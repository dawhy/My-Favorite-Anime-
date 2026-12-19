// Kana tables, mnemonics and Hepburn converters (romaji <-> kana).
{
const H = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
const R = "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n".split(" ");
const HD = "がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ";
const RD = "ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po".split(" ");
const HY = "きしちにひみりぎじびぴ", RYc = "k sh ch n h m r g j b p".split(" ");
const toK = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const toH = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

const tipH = {a:"A cross with a loop below: someone saying 'Ah!' at an apple.",i:"Two eels side by side: 'ii' (ee).",u:"A person hunched over a sore stomach: 'oo'.",e:"An exotic bird with a feather on its head: 'eh?'",o:"A UFO-like 'o' with a golf ball flying off the side.",ka:"A karate fighter swinging a blade, with a spark.",ki:"A key with two teeth.",ku:"A cuckoo bird's open beak: <",ke:"A keg standing next to a stick.",ko:"Two short lines, one above the other, like two koi fish swimming side by side: 'ko'. The top line ends in a tiny hook.",sa:"Like き with only one bar: a cross on top and a curve below, like a 'sa'murai bowing.",shi:"A fishing hook: a 'she'ep smiling.",su:"A swing with a loop: 'swoosh'.",se:"A mouth showing one fang: 'say!'",so:"A zig-zag sewing thread: 'sew'.",ta:"The letters t and a side by side: 'ta'.",chi:"Looks like a 5: a cheerleader holding up 5 fingers.",tsu:"A tsunami wave curling over.",te:"An arm reaching out (te means hand).",to:"A toe with a splinter in it.",na:"A cross and a knot: 'knot'.",ni:"A knee next to a stick: こ plus a bar.",nu:"Noodles twisted around chopsticks.",ne:"A cat (neko) with a curled tail.",no:"A 'no entry' swirl.",ha:"An H next to an a: 'Ha!'",hi:"A big grin: 'hee-hee'.",fu:"Mount Fuji with puffs of smoke.",he:"A little mountain peak: 'hey!' from the top.",ho:"は with an extra bar: a holy hat.",ma:"Mama with a ponytail.",mi:"Looks like 21: 'me' at 21.",mu:"A cow's face: 'moo'.",me:"An eye (me means eye) with a tear.",mo:"A fishhook catching 'more' fish.",ya:"A yak with horns.",yu:"A U-turning fish.",yo:"A yo-yo hanging on a string.",ra:"A rabbit with one ear up.",ri:"Reeds by the river.",ru:"A route that ends in a loop.",re:"A man kneeling, praying: 'ray'.",ro:"る without the loop: a road.",wa:"A wasp's curled tail.",wo:"Someone yelling 'whoa!' as a boomerang hits.",n:"A cursive lowercase n."};
const tipK = {a:"An axe.",i:"A person leaning: an eagle.",u:"う with a lid: 'oo' wearing a hat.",e:"An I-beam: 'e'levator.",o:"An opera singer with arms out.",ka:"か without the spark.",ki:"A key with two teeth: き without the curl at the bottom.",ku:"A cook's hat, tilted.",ke:"A leaning K.",ko:"A corner.",sa:"A signpost: 'sa'.",shi:"She smiles: dots stack left, stroke sweeps UP.",su:"A superhero's cape.",se:"Like せ: 'say'.",so:"Sewing needle: stroke falls DOWN from the top.",ta:"A taco with a filling.",chi:"A cheerleader in a crown.",tsu:"Tsunami: dots across the top, stroke falls DOWN.",te:"A telephone pole.",to:"A totem post.",na:"A nail: a cross.",ni:"Two knees: two lines.",nu:"Chopsticks crossed: noodles.",ne:"A necklace on a stand.",no:"One single slash: no.",ha:"Two lines laughing apart: 'ha!'",hi:"A heel kicking.",fu:"A hook: 'who?'",he:"Same as へ: a peak.",ho:"A holy cross with legs.",ma:"A mask's nose piece.",mi:"Three lines: mi (three).",mu:"A cow's nose: 'moo'.",me:"An X marks 'me'.",mo:"Like も without the hook.",ya:"Like や: a yak.",yu:"A U-boat lying sideways.",yo:"A backwards E: 'yo'.",ra:"A lid over フ: rah.",ri:"Like り: reeds.",ru:"Roots spreading.",re:"A leg kicking: 'ray'.",ro:"A robot's square head.",wa:"A water cup.",wo:"ワ with a bar: 'whoa'.",n:"ソ's cousin: stroke sweeps UP."};


// Picture words: a word that starts with each kana, with a picture.
const picH = {a:["あり","🐜","ant"],i:["いぬ","🐕","dog"],u:["うさぎ","🐇","rabbit"],e:["えび","🦐","shrimp"],o:["おにぎり","🍙","rice ball"],ka:["かさ","☂️","umbrella"],ki:["きつね","🦊","fox"],ku:["くるま","🚗","car"],ke:["けいたい","📱","cell phone"],ko:["こども","🧒","child"],sa:["さかな","🐟","fish"],shi:["しか","🦌","deer"],su:["すし","🍣","sushi"],se:["せんせい","🧑‍🏫","teacher"],so:["そら","🌤️","sky"],ta:["たまご","🥚","egg"],chi:["ちず","🗺️","map"],tsu:["つき","🌙","moon"],te:["て","✋","hand"],to:["とり","🐦","bird"],na:["なす","🍆","eggplant"],ni:["にんじん","🥕","carrot"],nu:["ぬいぐるみ","🧸","stuffed toy"],ne:["ねこ","🐈","cat"],no:["のみもの","🥤","drink"],ha:["はな","🌸","flower"],hi:["ひ","🔥","fire"],fu:["ふね","🚢","ship"],he:["へび","🐍","snake"],ho:["ほし","⭐","star"],ma:["まど","🪟","window"],mi:["みみ","👂","ear"],mu:["むし","🐛","bug"],me:["め","👁️","eye"],mo:["もも","🍑","peach"],ya:["やま","⛰️","mountain"],yu:["ゆき","❄️","snow"],yo:["よる","🌃","night"],ra:["らっぱ","🎺","trumpet"],ri:["りんご","🍎","apple"],ru:["るすばん","🏠","staying home"],re:["れいぞうこ","🧊","fridge"],ro:["ろうそく","🕯️","candle"],wa:["わに","🐊","crocodile"],wo:["ほんを よむ","📖","read a book (を marks the object)"],n:["みかん","🍊","mandarin orange (ん never starts a word)"],
ga:["がっこう","🏫","school"],gi:["ぎんこう","🏦","bank"],gu:["ぐんて","🧤","work gloves"],ge:["げた","👡","wooden sandals"],go:["ごはん","🍚","rice / meal"],za:["ざっし","📰","magazine"],ji:["じてんしゃ","🚲","bicycle"],zu:["ずぼん","👖","trousers"],ze:["ぜろ","0️⃣","zero"],zo:["ぞう","🐘","elephant"],da:["だんご","🍡","dumplings"],de:["でんわ","☎️","telephone"],do:["どうぶつ","🐾","animal"],ba:["ばなな","🍌","banana"],bi:["びょういん","🏥","hospital"],bu:["ぶた","🐖","pig"],be:["べんとう","🍱","boxed lunch"],bo:["ぼうし","🧢","hat"],pa:["ぱん","🍞","bread"],pi:["ぴあの","🎹","piano"],pu:["ぷーる","🏊","pool"],pe:["ぺんぎん","🐧","penguin"],po:["ぽすと","📮","mailbox"],
kya:["きゃべつ","🥬","cabbage"],kyu:["きゅうり","🥒","cucumber"],kyo:["きょうしつ","🏫","classroom"],sha:["しゃしん","📷","photo"],shu:["しゅくだい","📝","homework"],sho:["しょくどう","🍽️","cafeteria"],cha:["ちゃわん","🍵","tea bowl"],chu:["ちゅうしゃ","💉","injection"],cho:["ちょうちょ","🦋","butterfly"],nyu:["にゅういん","🛏️","hospital stay"],hyo:["ひょう","🐆","leopard"],ryo:["りょこう","🧳","trip"],gyu:["ぎゅうにゅう","🥛","milk"],ja:["じゃがいも","🥔","potato"],ju:["じゅうす","🧃","juice"],jo:["じょうろ","🚿","watering can"],byo:["びょうき","🤒","illness"]};
const picK = {a:["アイス","🍨","ice cream"],i:["イルカ","🐬","dolphin"],u:["ウイスキー","🥃","whisky"],e:["エレベーター","🛗","elevator"],o:["オレンジ","🍊","orange"],ka:["カメラ","📷","camera"],ki:["キウイ","🥝","kiwi"],ku:["クッキー","🍪","cookie"],ke:["ケーキ","🍰","cake"],ko:["コーヒー","☕","coffee"],sa:["サッカー","⚽","soccer"],shi:["シチュー","🍲","stew"],su:["スプーン","🥄","spoon"],se:["セーター","🧶","sweater"],so:["ソファ","🛋️","sofa"],ta:["タクシー","🚕","taxi"],chi:["チーズ","🧀","cheese"],tsu:["ツリー","🎄","Christmas tree"],te:["テレビ","📺","TV"],to:["トマト","🍅","tomato"],na:["ナイフ","🔪","knife"],ni:["ニンジャ","🥷","ninja"],nu:["ヌードル","🍜","noodles"],ne:["ネクタイ","👔","necktie"],no:["ノート","📓","notebook"],ha:["ハンバーガー","🍔","hamburger"],hi:["ヒーロー","🦸","hero"],fu:["フルーツ","🍇","fruit"],he:["ヘリコプター","🚁","helicopter"],ho:["ホテル","🏨","hotel"],ma:["マイク","🎤","microphone"],mi:["ミルク","🥛","milk"],mu:["ムービー","🎬","movie"],me:["メール","📧","email"],mo:["モンスター","👾","monster"],ya:["ヤシ","🌴","palm tree"],yu:["ユニフォーム","🎽","uniform"],yo:["ヨット","⛵","yacht"],ra:["ラジオ","📻","radio"],ri:["リボン","🎀","ribbon"],ru:["ルビー","💎","ruby"],re:["レモン","🍋","lemon"],ro:["ロボット","🤖","robot"],wa:["ワイン","🍷","wine"],wo:["(rare)","📜","ヲ is almost never used; を is written in hiragana"],n:["パン","🍞","bread (ン never starts a word)"],
ga:["ガム","🍬","chewing gum"],gi:["ギター","🎸","guitar"],gu:["グラス","🥂","glass"],ge:["ゲーム","🎮","video game"],go:["ゴルフ","⛳","golf"],ji:["ジュース","🧃","juice"],zu:["ズボン","👖","trousers"],ze:["ゼリー","🍮","jelly"],do:["ドア","🚪","door"],de:["デザート","🍨","dessert"],ba:["バス","🚌","bus"],bi:["ビール","🍺","beer"],bu:["ブーツ","👢","boots"],be:["ベッド","🛏️","bed"],bo:["ボール","⚽","ball"],pa:["パンダ","🐼","panda"],pi:["ピザ","🍕","pizza"],pu:["プール","🏊","pool"],pe:["ペン","🖊️","pen"],po:["ポスト","📮","mailbox"],
sha:["シャツ","👕","shirt"],sho:["ショップ","🏪","shop"],cho:["チョコ","🍫","chocolate"],ja:["ジャム","🫙","jam"],nyu:["ニュース","📰","news"],kya:["キャンプ","🏕️","camping"],kyu:["キューブ","🧊","cube"],ju:["ジュース","🧃","juice"],jo:["ジョギング","🏃","jogging"],fa:["ファン","🪭","fan"],fo:["フォーク","🍴","fork"],ti:["パーティー","🎉","party"],vi:["ヴァイオリン","🎻","violin"]};
function table(kata){
  const t = kata ? toK : (s => s), tip = kata ? tipK : tipH, P = kata ? picK : picH;
  const basic = [...H].map((c,i)=>({c:t(c),r:R[i],tip:tip[R[i]],pic:P[R[i]]}));
  const dak = [...HD].map((c,i)=>{ const id = c==="ぢ"?"dji":c==="づ"?"dzu":RD[i]; return {c:t(c),r:RD[i],id,pic:id===RD[i]?P[id]:undefined}; });
  const yo = [];
  [...HY].forEach((c,i)=>{["ゃ","ゅ","ょ"].forEach((s,j)=>{
    let base = RYc[i]; const v = ["a","u","o"][j];
    let r = (base==="sh"||base==="ch"||base==="j") ? base+v : base+"y"+v;
    yo.push({c:t(c+s),r,pic:P[r]});
  });});
  return {basic,dak,yo};
}
const EXT0 = [["ファ","fa"],["フィ","fi"],["フェ","fe"],["フォ","fo"],["ティ","ti"],["ディ","di"],["トゥ","tu"],["ドゥ","du"],["ウィ","wi"],["ウェ","we"],["ウォ","wo"],["ヴァ","va"],["ヴィ","vi"],["ヴ","vu"],["ヴェ","ve"],["ヴォ","vo"],["シェ","she"],["ジェ","je"],["チェ","che"],["ツァ","tsa"],["イェ","ye"],["デュ","dyu"],["フュ","fyu"]];
const EXT = EXT0.map(([c,r])=>({c,r,pic:picK[r]}));

// ---- kana -> romaji (Hepburn) ----
const K2R = {};
const add = (k,r)=>{K2R[k]=r;K2R[toK(k)]=r;};
[...H].forEach((c,i)=>add(c,R[i]));
[...HD].forEach((c,i)=>add(c,RD[i]));
table(false).yo.forEach(o=>add(o.c,o.r));
EXT.forEach(o=>K2R[o.c]=o.r);
Object.assign(K2R,{"ぁ":"a","ぃ":"i","ぅ":"u","ぇ":"e","ぉ":"o","ァ":"a","ィ":"i","ゥ":"u","ェ":"e","ォ":"o","ゔ":"vu","ゎ":"wa","ゐ":"i","ゑ":"e","ヰ":"i","ヱ":"e","、":", ","。":". ","？":"? ","！":"! ","「":"\"","」":"\"","・":" ","〜":"~","　":" "});
function kanaToRomaji(s){
  let out = "", i = 0;
  while (i < s.length){
    const two = s.slice(i,i+2), one = s[i];
    if (one==="っ"||one==="ッ"){
      const nx = K2R[s.slice(i+1,i+3)] || K2R[s[i+1]] || "";
      out += nx ? (nx.startsWith("ch") ? "t" : nx[0]) : "";
      i++; continue;
    }
    if (one==="ー"){ const m = out.match(/[aeiou]$/); out += m ? m[0] : "-"; i++; continue; }
    if (one==="ん"||one==="ン"){
      const nx = K2R[s.slice(i+1,i+3)] || K2R[s[i+1]] || "";
      out += /^[aeiouy]/.test(nx) ? "n'" : "n"; i++; continue;
    }
    if (K2R[two] && two.length===2 && /[ゃゅょャュョァィゥェォ]/.test(two[1])){ out += K2R[two]; i+=2; continue; }
    out += K2R[one] !== undefined ? K2R[one] : one; i++;
  }
  return out;
}
// Sentence-level: spaces separate words; particle は/へ/を read wa/e/o.
function sentenceRomaji(spaced){
  const fixed = {"こんにちは":"konnichiwa","こんばんは":"konbanwa","では":"dewa","じゃあ":"jaa"};
  return spaced.split(/(\s+)/).map(w=>{
    if (/^\s+$/.test(w)) return " ";
    const core = w.replace(/[、。？！?!,.]+$/,""), tail = w.slice(core.length);
    const T = kanaToRomaji(tail);
    if (fixed[core]) return fixed[core]+T;
    if (core==="は") return "wa"+T; if (core==="へ") return "e"+T; if (core==="を") return "o"+T;
    if (core.length>1){
      if (/を$/.test(core)) return kanaToRomaji(core.slice(0,-1))+" o"+T;
      if (/[^ん]は$/.test(core) && !/では$/.test(core)) return kanaToRomaji(core.slice(0,-1))+" wa"+T;
      if (/では$/.test(core) && core.length>2) return kanaToRomaji(core.slice(0,-2))+" de wa"+T;
    }
    return kanaToRomaji(w);
  }).join("").replace(/\s+/g," ").replace(/\s+([,.?!])/g,"$1").trim();
}
// ---- romaji -> kana (IME style) ----
const R2K = {};
Object.entries(K2R).forEach(([k,r])=>{ if (/^[ぁ-ゖ]+$/.test(k) && /^[a-z]+$/.test(r) && !(r in R2K)) R2K[r]=k; });
Object.assign(R2K,{si:"し",ti:"ち",tu:"つ",hu:"ふ",zi:"じ",di:"ぢ",du:"づ",jya:"じゃ",jyu:"じゅ",jyo:"じょ",sya:"しゃ",syu:"しゅ",syo:"しょ",tya:"ちゃ",tyu:"ちゅ",tyo:"ちょ",cya:"ちゃ",cyu:"ちゅ",cyo:"ちょ",wo:"を",ji:"じ",zu:"ず",fa:"ふぁ",fi:"ふぃ",fe:"ふぇ",fo:"ふぉ",she:"しぇ",je:"じぇ",che:"ちぇ",ye:"いぇ",wi:"うぃ",we:"うぇ",xa:"ぁ",xi:"ぃ",xu:"ぅ",xe:"ぇ",xo:"ぉ",xtsu:"っ",ltu:"っ",xtu:"っ",va:"ゔぁ",vi:"ゔぃ",vu:"ゔ",ve:"ゔぇ",vo:"ゔぉ",ti_:"てぃ",dhi:"でぃ",thi:"てぃ"});
function romajiToKana(src){
  let out = "", i = 0;
  const s = src.replace(/(^|\s)wa(?=\s|[.,!?]|$)/g,"$1は").replace(/(^|\s)e(?=\s)/g,"$1へ");
  while (i < s.length){
    const ch = s[i];
    const upper = /[A-Z]/.test(ch);
    const low = s.slice(i).toLowerCase();
    if (ch==="-" && upper===false && /[A-Z]/.test(s[i-1]||"")){ out+="ー"; i++; continue; }
    if (!/[a-z]/i.test(ch)){ out += ch==="-"?"ー":ch==="."?"。":ch===","?"、":ch==="?"?"？":ch; i++; continue; }
    const cv = x => upper ? toK(x) : x;
    // n handling
    if (low[0]==="n"){
      if (low[1]==="'"){ out+=cv("ん"); i+=2; continue; }
      if (low[1]==="n" && !/[aiueoy]/.test(low[2]||"")){ out+=cv("ん"); i+=2; continue; }
      if (low[1]==="n" && /[aiueoy]/.test(low[2]||"")){ out+=cv("ん"); i+=1; continue; }
      if (!low[1] || !/[aiueoy]/.test(low[1])){ out+=cv("ん"); i++; continue; }
    }
    // doubled consonant
    if (/[bcdfghjkmpqrstvwxyz]/.test(low[0]) && low[1]===low[0]){ out+=cv("っ"); i++; continue; }
    if (low.startsWith("tch")){ out+=cv("っ"); i++; continue; }
    // long vowel in katakana: repeated vowel after uppercase -> ー
    let hit = false;
    for (let L=4; L>=1; L--){
      const k = low.slice(0,L);
      if (R2K[k]){
        out += cv(R2K[k]); i+=L; hit=true; break;
      }
    }
    if (!hit){ out += ch; i++; }
  }
  // katakana long vowels: ア + ア etc written as ー when typed as doubled vowel in caps
  return out.replace(/([ァ-ヺ])([アイウエオ])/g,(m,a,b)=>{
    const v = (K2R[a]||"").slice(-1), map = {a:"ア",i:"イ",u:"ウ",e:"エ",o:"オ"};
    return (map[v]===b || (v==="o"&&b==="ウ"&&false)) ? a+"ー" : m;
  });
}
const isKana = s => /[぀-ヿ]/.test(s);
const hasJa = s => /[぀-ヿ㐀-鿿]/.test(s);

window.KANA = {table, EXT, toK, toH, kanaToRomaji, sentenceRomaji, romajiToKana, isKana, hasJa};
}

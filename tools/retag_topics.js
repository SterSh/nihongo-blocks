// Re-sorts words that are still in "Everyday words & other" into more specific topics.
// Run:  node tools/retag_topics.js        (rewrites only the topic field in data.js, line by line)
//       node tools/retag_topics.js --dry  (just prints the new counts)
const fs = require("fs");
const OTHER = "Everyday words & other";
const R = (s) => new RegExp(s, "i");
// First match wins. m = regex on the English meaning, k = regex on the Japanese word.
const RULES = [
  ["Body & health", "\\b(body|blood|disease|illness|sick|medicine|medical|doctor|hospital|health|injur|wound|pain|ache|fever|cough|surgery|skin|bone|muscle|brain|lung|stomach|breath|hair|nail|tooth|teeth|eye|ear|nose|throat|finger|hand|foot|leg|arm|face|physical|sleep|pregnan|cure|treatment|symptom|infect|virus|cancer|nurse)\\b", ""],
  ["Food & drink", "\\b(food|eat|drink|meal|cook|rice|bread|meat|vegetable|fruit|tea|coffee|alcohol|sake|wine|beer|sugar|salt|seasoning|soup|noodle|sweet|taste|flavou?r|delicious|restaurant|kitchen|dish|bowl|bake|boil|fry|feast|appetite|hunger|thirst|vinegar|oil|flour|egg|milk|bean|cake|candy|snack)\\b", ""],
  ["Clothing & things", "\\b(cloth|clothes|clothing|wear|dress|shirt|coat|hat|shoe|sock|glove|belt|fabric|textile|cotton|silk|wool|leather|bag|umbrella|glasses|ring|jewel|accessor|towel|kimono|tool|knife|scissors|needle|rope|string|thread|box|bottle|cup|pot|furniture|desk|chair|key|toy|doll|machine|device|equipment|appliance)\\b", ""],
  ["Transport & travel", "\\b(station|car|bus|ship|boat|plane|airplane|flight|airport|road|street|route|travel|trip|journey|tour|ticket|passport|drive|ride|traffic|vehicle|bicycle|bike|port|harbou?r|bridge|depart|arrive|luggage|sightsee|hotel|inn|abroad|overseas)\\b", ""],
  ["Nature, weather & animals", "\\b(animal|bird|fish|insect|dog|cat|horse|cow|pig|bug|plant|tree|flower|grass|leaf|forest|wood|mountain|river|sea|ocean|lake|island|beach|shore|earth|soil|stone|rock|sand|rain|snow|wind|storm|cloud|sky|sun|moon|star|weather|climate|season|spring|summer|autumn|winter|fire|water|ice|heat|cold|wave|tide|crop|farm|harvest|seed|root|branch|petal|fur|feather|wing)\\b", ""],
  ["Family & people", "\\b(person|people|man|woman|child|children|baby|boy|girl|adult|youth|elder|friend|neighbou?r|guest|stranger|family|relative|husband|wife|parent|mother|father|brother|sister|son|daughter|grand|uncle|aunt|cousin|married|marriage|wedding|birth|born|generation|lady|gentleman|teacher|student|master|boss|employee|colleague|lover|foreigner)\\b", ""],
  ["Time & dates", "\\b(time|day|week|month|year|hour|minute|second|morning|evening|night|noon|today|tomorrow|yesterday|now|soon|early|late|ago|period|era|century|date|calendar|moment|schedule|deadline|season|always|never|often|sometimes|already|ever|during|recent|former|future|past|present)\\b", ""],
  ["Money & business", "\\b(money|price|cost|fee|fare|pay|payment|expense|spend|buy|sell|sale|shop|store|market|trade|business|company|corporation|firm|industry|economy|economic|finance|financial|bank|tax|profit|loss|debt|loan|income|salary|wage|budget|account|invest|stock|export|import|commerce|commercial|customer|client|contract|insurance|property|asset|fortune|coin|bill)\\b", ""],
  ["Society & government", "\\b(government|state|nation|national|country|public|society|social|politic|law|legal|rule|regulation|right|duty|obligation|court|judge|crime|criminal|police|prison|army|military|war|battle|peace|enemy|revolution|election|vote|president|minister|official|authority|power|control|system|institution|organization|association|committee|council|citizen|population|culture|tradition|custom|history|religion|religious|faith|god|temple|shrine|international|foreign|diplomat|treaty|policy|reform|protest|army|soldier|weapon)\\b", ""],
  ["Places & buildings", "\\b(place|building|house|home|room|door|window|wall|roof|floor|stairs|garden|yard|park|town|city|village|region|district|ward|prefecture|neighbou?rhood|location|site|corner|entrance|exit|office|hall|library|museum|school|church|hotel|shop|facility|castle|tower|shed|hut|cabin|apartment|street|capital|center|centre)\\b", ""],
  ["School & work", "\\b(study|learn|school|lesson|exam|test|homework|education|educat|research|science|scientific|knowledge|subject|theory|university|college|degree|lecture|teach|teaching|train|training|work|job|occupation|profession|career|task|employ|hire|retire|labou?r|worker|staff|manager|management|administration|engineer|technician|technology|technical|skill|ability|experience|project|meeting|report|document|paper|essay|book|novel|poem|poetry|literature|writing|text|dictionary|library|art|music|musical|perform|sport|game|play|exercise|practice)\\b", ""],
  ["Feelings & mind", "\\b(feel|feeling|emotion|mood|heart|mind|spirit|soul|thought|think|idea|opinion|belief|believe|doubt|worry|anxiety|fear|afraid|anger|angry|joy|happy|happiness|sad|sadness|sorrow|lonely|love|hate|like|dislike|pleasure|pleasant|unpleasant|annoy|surprise|shock|calm|nervous|patient|gentle|kind|cruel|brave|shy|proud|shame|embarrass|regret|hope|wish|desire|want|will|intention|attitude|personality|character|temper|nature|sense|memory|remember|forget|imagine|dream|understand|misunderstand|realize|care|attention|concentrate|enthusias|interest|curious|honest|serious|diligent|lazy|selfish|polite|rude|rough|tender|smart|foolish|stupid|wise|clever)\\b", ""],
  ["Communication & language", "\\b(say|speak|talk|tell|word|language|sentence|expression|phrase|speech|voice|call|answer|reply|question|ask|explain|explanation|discuss|discussion|conversation|chat|message|letter|mail|email|phone|telephone|news|information|report|notice|announce|advertis|broadcast|television|radio|newspaper|magazine|media|communicat|contact|introduc|greet|thank|apolog|promise|agree|refuse|reject|accept|request|suggest|propose|advice|warn|tell|rumou?r|name|title|translat|interpret|meaning|symbol|sign|mark|code)\\b", ""],
  ["Actions & movement", "\\b(go|come|move|walk|run|jump|climb|fall|rise|raise|lift|carry|bring|take|put|set|hold|grab|catch|throw|push|pull|hit|strike|cut|break|break|tear|open|close|shut|turn|rotate|spin|roll|shake|swing|fold|bend|stretch|spread|pour|fill|empty|gather|collect|join|connect|separate|divide|split|mix|combine|exchange|replace|change|return|leave|enter|exit|pass|cross|follow|lead|chase|escape|stop|start|begin|end|finish|continue|repeat|stay|remain|wait|hurry|rush|slow|quick|fast|speed|accelerate|swim|fly|float|sink|drift|flow|stream|pile|stack|hang|stick|attach|tie|bind|wrap|cover|hide|reveal|show|display|appear|disappear|vanish|exist|happen|occur|become|get|make|do|use|try|attempt|handle|treat|deal|manage|operate|apply|adopt|select|choose|decide|compare|measure|count|calculate|check|examine|inspect|investigate|search|seek|find|discover|invent|create|produce|build|construct|destroy|repair|fix|clean|wash|polish|decorate|arrange|organize|prepare|store|keep|save|protect|defend|attack|invade|win|lose|defeat|fight|compete|struggle)\\b", ""],
];
const rx = RULES.map(([t, m, k]) => [t, R(m), k ? new RegExp(k) : null]);
function tag(expr, meaning, pos) {
  const m = meaning.replace(/\([^)]*\)/g, " ");
  for (const [t, mr, kr] of rx) {
    if (t === "Actions & movement" && pos !== "Verbs") continue;
    if (mr.test(m) || (kr && kr.test(expr))) return t;
  }
  return OTHER;
}
const dry = process.argv.includes("--dry");
const file = require("path").join(__dirname, "..", "data.js");
const lines = fs.readFileSync(file, "utf8").split("\n");
const counts = {};
let changed = 0;
const re = /^(\s*\[)("(?:[^"\\]|\\.)*"),\s*("(?:[^"\\]|\\.)*"),\s*("(?:[^"\\]|\\.)*"),\s*("(?:[^"\\]|\\.)*"),\s*"([^"]*)"(.*)$/;
const out = lines.map((ln) => {
  const mt = ln.match(re);
  if (!mt || !mt[6].match(/&|Everyday/)) return ln;
  let topic = mt[6];
  if (topic === OTHER) {
    const nt = tag(JSON.parse(mt[2]), JSON.parse(mt[4]), JSON.parse(mt[5]));
    if (nt !== OTHER) { topic = nt; changed++; }
  }
  counts[topic] = (counts[topic] || 0) + 1;
  return `${mt[1]}${mt[2]}, ${mt[3]}, ${mt[4]}, ${mt[5]}, "${topic}"${mt[7]}`;
});
console.log("changed", changed);
console.log(counts);
if (!dry) fs.writeFileSync(file, out.join("\n"));

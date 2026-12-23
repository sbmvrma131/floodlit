// Four-option questions built from tables of results. Each table was checked against a published list in December 2026.
// Shared awards, and results still under appeal (Africa Cup of Nations 2025), are left out on purpose.
const rows = s => s.trim().split('\n').map(l => l.split('|').map(x => x.trim()));

// year | host | winner | runner-up
const WC = rows(`
1930|Uruguay|Uruguay|Argentina
1934|Italy|Italy|Czechoslovakia
1938|France|Italy|Hungary
1954|Switzerland|West Germany|Hungary
1958|Sweden|Brazil|Sweden
1962|Chile|Brazil|Czechoslovakia
1966|England|England|West Germany
1970|Mexico|Brazil|Italy
1974|West Germany|West Germany|Netherlands
1978|Argentina|Argentina|Netherlands
1982|Spain|Italy|West Germany
1986|Mexico|Argentina|West Germany
1990|Italy|West Germany|Argentina
1994|United States|Brazil|Italy
1998|France|France|Brazil
2002|Japan and South Korea|Brazil|Germany
2006|Germany|Italy|France
2010|South Africa|Spain|Netherlands
2014|Brazil|Germany|Argentina
2018|Russia|France|Croatia
2022|Qatar|Argentina|France
2026||Spain|Argentina`);
const WWC = rows(`
1991|China|United States|Norway
1995|Sweden|Norway|Germany
1999|United States|United States|China
2003|United States|Germany|Sweden
2007|China|Germany|Brazil
2011|Germany|Japan|United States
2015|Canada|United States|Japan
2019|France|United States|Netherlands
2023|Australia and New Zealand|Spain|England`);
const EURO = rows(`
1960|France|Soviet Union|Yugoslavia
1964|Spain|Spain|Soviet Union
1968|Italy|Italy|Yugoslavia
1972|Belgium|West Germany|Soviet Union
1976|Yugoslavia|Czechoslovakia|West Germany
1980|Italy|West Germany|Belgium
1984|France|France|Spain
1988|West Germany|Netherlands|Soviet Union
1992|Sweden|Denmark|Germany
1996|England|Germany|Czech Republic
2000|Belgium and Netherlands|France|Italy
2004|Portugal|Greece|Portugal
2008|Austria and Switzerland|Spain|Germany
2012|Poland and Ukraine|Spain|Italy
2016|France|Portugal|France
2020||Italy|England
2024|Germany|Spain|England`);
const COPA = rows(`
1993|Ecuador|Argentina|Mexico
1995|Uruguay|Uruguay|Brazil
1997|Bolivia|Brazil|Bolivia
1999|Paraguay|Brazil|Uruguay
2001|Colombia|Colombia|Mexico
2004|Peru|Brazil|Argentina
2007|Venezuela|Brazil|Argentina
2011|Argentina|Uruguay|Paraguay
2015|Chile|Chile|Argentina
2016|United States|Chile|Argentina
2019|Brazil|Brazil|Peru
2021|Brazil|Argentina|Brazil
2024|United States|Argentina|Colombia`);
const AFCON = rows(`
1996|South Africa|South Africa|Tunisia
1998|Burkina Faso|Egypt|South Africa
2000|Ghana and Nigeria|Cameroon|Nigeria
2002|Mali|Cameroon|Senegal
2004|Tunisia|Tunisia|Morocco
2006|Egypt|Egypt|Ivory Coast
2008|Ghana|Egypt|Cameroon
2010|Angola|Egypt|Ghana
2012|Equatorial Guinea and Gabon|Zambia|Ivory Coast
2013|South Africa|Nigeria|Burkina Faso
2015|Equatorial Guinea|Ivory Coast|Ghana
2017|Gabon|Cameroon|Egypt
2019|Egypt|Algeria|Senegal
2021|Cameroon|Senegal|Egypt
2023|Ivory Coast|Ivory Coast|Nigeria`);
// year of the final | city | winner | runner-up
const CL = rows(`
1993|Munich|Marseille|AC Milan
1994|Athens|AC Milan|Barcelona
1995|Vienna|Ajax|AC Milan
1996|Rome|Juventus|Ajax
1997|Munich|Borussia Dortmund|Juventus
1998|Amsterdam|Real Madrid|Juventus
1999|Barcelona|Manchester United|Bayern Munich
2000|Saint-Denis, Paris|Real Madrid|Valencia
2001|Milan|Bayern Munich|Valencia
2002|Glasgow|Real Madrid|Bayer Leverkusen
2003|Manchester|AC Milan|Juventus
2004|Gelsenkirchen|Porto|Monaco
2005|Istanbul|Liverpool|AC Milan
2006|Saint-Denis, Paris|Barcelona|Arsenal
2007|Athens|AC Milan|Liverpool
2008|Moscow|Manchester United|Chelsea
2009|Rome|Barcelona|Manchester United
2010|Madrid|Inter Milan|Bayern Munich
2011|London|Barcelona|Manchester United
2012|Munich|Chelsea|Bayern Munich
2013|London|Bayern Munich|Borussia Dortmund
2014|Lisbon|Real Madrid|Atlético Madrid
2015|Berlin|Barcelona|Juventus
2016|Milan|Real Madrid|Atlético Madrid
2017|Cardiff|Real Madrid|Juventus
2018|Kyiv|Real Madrid|Liverpool
2019|Madrid|Liverpool|Tottenham Hotspur
2020|Lisbon|Bayern Munich|Paris Saint-Germain
2021|Porto|Chelsea|Manchester City
2022|Saint-Denis, Paris|Real Madrid|Liverpool
2023|Istanbul|Manchester City|Inter Milan
2024|London|Real Madrid|Borussia Dortmund
2025|Munich|Paris Saint-Germain|Inter Milan
2026|Budapest|Paris Saint-Germain|Arsenal`);
// year the season ended | champions | runners-up | Golden Boot (blank when shared) | goals
const PL = rows(`
1993|Manchester United|Aston Villa|Teddy Sheringham|22
1994|Manchester United|Blackburn Rovers|Andy Cole|34
1995|Blackburn Rovers|Manchester United|Alan Shearer|34
1996|Manchester United|Newcastle United|Alan Shearer|31
1997|Manchester United|Newcastle United|Alan Shearer|25
1998|Arsenal|Manchester United||
1999|Manchester United|Arsenal||
2000|Manchester United|Arsenal|Kevin Phillips|30
2001|Manchester United|Arsenal|Jimmy Floyd Hasselbaink|23
2002|Arsenal|Liverpool|Thierry Henry|24
2003|Manchester United|Arsenal|Ruud van Nistelrooy|25
2004|Arsenal|Chelsea|Thierry Henry|30
2005|Chelsea|Arsenal|Thierry Henry|25
2006|Chelsea|Manchester United|Thierry Henry|27
2007|Manchester United|Chelsea|Didier Drogba|20
2008|Manchester United|Chelsea|Cristiano Ronaldo|31
2009|Manchester United|Liverpool|Nicolas Anelka|19
2010|Chelsea|Manchester United|Didier Drogba|29
2011|Manchester United|Chelsea||
2012|Manchester City|Manchester United|Robin van Persie|30
2013|Manchester United|Manchester City|Robin van Persie|26
2014|Manchester City|Liverpool|Luis Suárez|31
2015|Chelsea|Manchester City|Sergio Agüero|26
2016|Leicester City|Arsenal|Harry Kane|25
2017|Chelsea|Tottenham Hotspur|Harry Kane|29
2018|Manchester City|Manchester United|Mohamed Salah|32
2019|Manchester City|Liverpool||
2020|Liverpool|Manchester City|Jamie Vardy|23
2021|Manchester City|Manchester United|Harry Kane|23
2022|Manchester City|Liverpool||
2023|Manchester City|Arsenal|Erling Haaland|36
2024|Manchester City|Arsenal|Erling Haaland|27
2025|Liverpool|Arsenal|Mohamed Salah|29
2026|Arsenal|Manchester City|Erling Haaland|27`);
// year | player | club
const BALLON = rows(`
1990|Lothar Matthäus|Inter Milan
1991|Jean-Pierre Papin|Marseille
1992|Marco van Basten|AC Milan
1993|Roberto Baggio|Juventus
1994|Hristo Stoichkov|Barcelona
1995|George Weah|AC Milan
1996|Matthias Sammer|Borussia Dortmund
1997|Ronaldo Nazário|Inter Milan
1998|Zinedine Zidane|Juventus
1999|Rivaldo|Barcelona
2000|Luís Figo|Real Madrid
2001|Michael Owen|Liverpool
2002|Ronaldo Nazário|Real Madrid
2003|Pavel Nedvěd|Juventus
2004|Andriy Shevchenko|AC Milan
2005|Ronaldinho|Barcelona
2006|Fabio Cannavaro|Real Madrid
2007|Kaká|AC Milan
2008|Cristiano Ronaldo|Manchester United
2009|Lionel Messi|Barcelona
2010|Lionel Messi|Barcelona
2011|Lionel Messi|Barcelona
2012|Lionel Messi|Barcelona
2013|Cristiano Ronaldo|Real Madrid
2014|Cristiano Ronaldo|Real Madrid
2015|Lionel Messi|Barcelona
2016|Cristiano Ronaldo|Real Madrid
2017|Cristiano Ronaldo|Real Madrid
2018|Luka Modrić|Real Madrid
2019|Lionel Messi|Barcelona
2021|Lionel Messi|Paris Saint-Germain
2022|Karim Benzema|Real Madrid
2023|Lionel Messi|Inter Miami
2024|Rodri|Manchester City
2025|Ousmane Dembélé|Paris Saint-Germain
2026|Harry Kane|Bayern Munich`);
// year | player | goals
const BOOT = rows(`
1966|Eusébio|9
1970|Gerd Müller|10
1974|Grzegorz Lato|7
1978|Mario Kempes|6
1982|Paolo Rossi|6
1986|Gary Lineker|6
1990|Salvatore Schillaci|6
1998|Davor Šuker|6
2002|Ronaldo Nazário|8
2006|Miroslav Klose|5
2010|Thomas Müller|5
2014|James Rodríguez|6
2018|Harry Kane|6
2022|Kylian Mbappé|8
2026|Kylian Mbappé|10`);
const BALL = rows(`
1982|Paolo Rossi
1986|Diego Maradona
1990|Salvatore Schillaci
1994|Romário
1998|Ronaldo Nazário
2002|Oliver Kahn
2006|Zinedine Zidane
2010|Diego Forlán
2014|Lionel Messi
2018|Luka Modrić
2022|Lionel Messi
2026|Rodri`);

const the = n => /^(Netherlands|United States|Soviet Union|Czech Republic)$/.test(n) ? 'the ' + n : n;
const cap = s => s[0].toUpperCase() + s.slice(1);
const same = n => ({ 'West Germany': 'Germany', 'Czech Republic': 'Czechoslovakia' }[n] || n);
const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const season = y => `${y - 1}–${String(y).slice(2)}`;
const age = y => y >= 2008 ? 1 : y >= 1996 ? 2 : 3, older = (d, y = 0) => d === 1 && y >= 2014 ? 1 : Math.min(3, d + 1);

// Three wrong options from the same table, taken from nearby years so they are believable.
function options(right, year, all) {
  const got = [], used = new Set([same(right)]);
  for (const [, n] of mix(all).filter(([, n]) => n).sort((a, b) => Math.abs(a[0] - year) - Math.abs(b[0] - year))) { if (used.has(same(n))) continue; used.add(same(n)); got.push(n); if (got.length === 6) break; }
  return [right, ...mix(got).slice(0, 3)];
}
export const FACTS = [];
const add = (id, top, d, q, right, year, all, f) => { const o = options(right, +year, all); if (o.length === 4) FACTS.push({ type: 'pick', id: 'g-' + id, top, d, q, o, f }); };

function cup(key, top, table, name, noun, hosts, harder = 0) {
  const teams = table.flatMap(r => [[r[0], r[2]], [r[0], r[3]]]), places = table.map(r => [r[0], r[1]]);
  for (const [y, h, w, l] of table) {
    const d = Math.min(3, age(+y) + harder), f = `${cap(the(w))} beat ${the(l)} in the ${y} final${h ? `, ${hosts ? 'at a tournament held in' : 'played in'} ${the(h)}` : ''}.`;
    add(`${key}-w-${y}`, top, d, `Who won the ${y} ${name}?`, w, y, teams, f);
    add(`${key}-l-${y}`, top, older(d, +y), `Who did ${the(w)} beat in the ${y} ${noun} final?`, l, y, teams.filter(t => same(t[1]) !== same(w)), f);
    if (h) add(`${key}-h-${y}`, top, hosts ? older(d, +y) : 3, hosts ? `Who hosted the ${y} ${name}?` : `Which city staged the ${y} ${noun} final?`, h, y, places.filter(p => !p[1].includes(h) && !h.includes(p[1])), f);
  }
}
cup('wc', 'wc', WC, 'men\'s World Cup', 'World Cup', true);
cup('wwc', 'wc', WWC, 'Women\'s World Cup', 'Women\'s World Cup', true, 1);
cup('euro', 'intl', EURO, 'men\'s Euros', 'Euros', true);
cup('copa', 'intl', COPA, 'Copa América', 'Copa América', true, 1);
cup('afcon', 'intl', AFCON, 'Africa Cup of Nations', 'Africa Cup of Nations', true, 1);
cup('cl', 'euro', CL, 'Champions League final', 'Champions League', false);
for (const [y, c, r, p, g] of PL) {
  const s = season(+y), d = age(+y), f = `${c} finished ahead of ${r} in ${s}.`, clubs = PL.flatMap(x => [[x[0], x[1]], [x[0], x[2]]]);
  add(`pl-w-${y}`, 'pl', d, `Who won the Premier League in ${s}?`, c, y, clubs, f);
  add(`pl-r-${y}`, 'pl', older(d, +y), `${c} won the Premier League in ${s}. Who came second?`, r, y, clubs.filter(x => x[1] !== c), f);
  if (p) add(`pl-g-${y}`, 'pl', older(d, +y), `Who won the Premier League Golden Boot in ${s}, with ${g} goals?`, p, y, PL.map(x => [x[0], x[3]]), `${p} scored ${g} league goals that season.`);
}
for (const [y, p, c] of BALLON) {
  add(`bo-${y}`, 'stars', age(+y), `Who won the men's Ballon d'Or in ${y}?`, p, y, BALLON, `${p} was at ${c} when he won it.`);
  if (BALLON.filter(x => x[1] === p).length === 1) add(`boc-${y}`, 'stars', older(age(+y), +y), `Which club was ${p} at when he won the ${y} Ballon d'Or?`, c, y, BALLON.map(x => [x[0], x[2]]), `${p} won it once, in ${y}.`);
}
for (const [y, p, g] of BOOT) add(`boot-${y}`, 'wc', age(+y), `Who was top scorer at the ${y} men's World Cup, with ${g} goals?`, p, y, BOOT, `${p} finished the tournament with ${g} goals.`);
for (const [y, p] of BALL) add(`ball-${y}`, 'wc', older(age(+y), +y), `Who was named best player of the ${y} men's World Cup?`, p, y, BALL, `${p} won the Golden Ball in ${y}.`);

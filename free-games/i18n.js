// The free games list (/free-games) and the year pages in other languages, at /<prefix>/free-games
// and /<prefix>/epic-free-games-<year>, for people searching in their own language. page.js
// renders every language from the same data; these are the words. Game names stay as the store
// has them, and the emails are in English, which the signup box says.
// Each language: locale (for dates, numbers and plurals), hreflang, path prefix, its own name,
// og:locale, text direction and the strings. a(text) makes the mystery games link.

// Plural forms by Intl.PluralRules category ("one", "few", "many", "other"...).
const plural = (locale, forms) => (n) => {
  const form = forms[new Intl.PluralRules(locale).select(n)] || forms.other;
  return form.replace("#", n.toLocaleString(locale));
};

const LANGS = {
  en: {
    locale: "en-US", hreflang: "en", prefix: "", name: "English", og: "en_US", dir: "ltr",
    games: plural("en-US", { one: "# game", other: "# games" }),
    titleAll: (first, newest) => `Epic Free Games List & History ${first}–${newest}: Every Free Game on the Epic Games Store`,
    titleYear: (year, n, soFar) => `Epic Free Games ${year}: All ${n} Free Games${soFar ? " So Far" : ""} on the Epic Games Store`,
    descAll: (first, n) => `The full history of every game the Epic Games Store has given away for free since December ${first}: ${n} giveaways, with the dates each one was free.`,
    descYear: (year, n, soFar) => `Every game the Epic Games Store gave away for free in ${year}${soFar ? " so far" : ""}: ${n} giveaways, month by month, with the dates each one was free.`,
    h1All: "Epic free games list and history",
    h1Year: (year) => `Epic free games ${year}`,
    leadAll: (first, n) => `All ${n} games Epic has given away since December ${first}, and when each one was free.`,
    leadYear: (year, n, soFar) => `All ${n} games the Epic Games Store gave away in ${year}${soFar ? " so far" : ""}, month by month, and when each one was free.`,
    updated: (date) => `Updated ${date}`,
    searchAll: (n) => `Search ${n} games`,
    searchYear: (n, year) => `Search ${n} games from ${year}`,
    searchLabel: "Search games", yearLabel: "Year", allYears: "All years",
    empty: "No games match that search.",
    all: "All", older: "Older", byYear: "Free games by year",
    mystery: (a) => `Looking for the December ones? ${a("See every holiday mystery game")}`,
    nextWeek: "Next week", freeNow: "Free now",
    normally: (price) => `normally ${price}`,
    signupTitle: "Want the next ones in your inbox?",
    signupText: "Epic Free Games Mail emails you the new free games every Thursday.",
    signupLink: "Sign up for free",
    footerLead: "Free games on Epic, Steam and GOG in one list:", footerLink: "Free PC games right now",
    credits: "Images from Steam and the Epic Games Store. Not affiliated with Epic Games or Valve.",
    privacy: "Privacy Policy",
    navAll: "All free games", navAdvertise: "Advertise", navSubscribe: "Subscribe",
    home: "Home", freeGames: "Free games", languages: "Languages",
  },
  es: {
    locale: "es-ES", hreflang: "es", prefix: "/es", name: "Español", og: "es_ES", dir: "ltr",
    games: plural("es-ES", { one: "# juego", other: "# juegos" }),
    titleAll: (first, newest) => `Juegos gratis de Epic: lista e historial ${first}–${newest}, todos los juegos gratis de Epic Games Store`,
    titleYear: (year, n, soFar) => `Juegos gratis de Epic ${year}: los ${n} juegos gratis de Epic Games Store${soFar ? " hasta ahora" : ""}`,
    descAll: (first, n) => `El historial completo de todos los juegos que Epic Games Store ha regalado desde diciembre de ${first}: ${n} juegos, con las fechas en que cada uno fue gratis.`,
    descYear: (year, n, soFar) => `Todos los juegos que Epic Games Store regaló en ${year}${soFar ? " hasta ahora" : ""}: ${n} juegos, mes a mes, con las fechas en que cada uno fue gratis.`,
    h1All: "Lista e historial de juegos gratis de Epic",
    h1Year: (year) => `Juegos gratis de Epic ${year}`,
    leadAll: (first, n) => `Los ${n} juegos que Epic ha regalado desde diciembre de ${first}, y cuándo fue gratis cada uno.`,
    leadYear: (year, n, soFar) => `Los ${n} juegos que Epic Games Store regaló en ${year}${soFar ? " hasta ahora" : ""}, mes a mes, y cuándo fue gratis cada uno.`,
    updated: (date) => `Actualizado el ${date}`,
    searchAll: (n) => `Buscar entre ${n} juegos`,
    searchYear: (n, year) => `Buscar entre ${n} juegos de ${year}`,
    searchLabel: "Buscar juegos", yearLabel: "Año", allYears: "Todos los años",
    empty: "Ningún juego coincide con la búsqueda.",
    all: "Todos", older: "Anteriores", byYear: "Juegos gratis por año",
    mystery: (a) => `¿Buscas los de diciembre? ${a("Mira todos los juegos misteriosos navideños")}`,
    nextWeek: "La próxima semana", freeNow: "Gratis ahora",
    normally: (price) => `normalmente ${price}`,
    signupTitle: "¿Quieres recibir los próximos en tu correo?",
    signupText: "Epic Free Games Mail te envía los nuevos juegos gratis cada jueves (el correo está en inglés).",
    signupLink: "Suscríbete gratis",
    footerLead: "Juegos gratis de Epic, Steam y GOG en una sola lista:", footerLink: "Juegos de PC gratis ahora mismo",
    credits: "Imágenes de Steam y Epic Games Store. Sin relación con Epic Games ni Valve.",
    privacy: "Política de privacidad",
    navAll: "Juegos gratis", navAdvertise: "Publicidad", navSubscribe: "Suscribirse",
    home: "Inicio", freeGames: "Juegos gratis", languages: "Idiomas",
  },
  "pt-br": {
    locale: "pt-BR", hreflang: "pt-BR", prefix: "/pt-br", name: "Português (Brasil)", og: "pt_BR", dir: "ltr",
    games: plural("pt-BR", { one: "# jogo", other: "# jogos" }),
    titleAll: (first, newest) => `Jogos grátis da Epic: lista e histórico ${first}–${newest}, todos os jogos grátis da Epic Games Store`,
    titleYear: (year, n, soFar) => `Jogos grátis da Epic ${year}: os ${n} jogos grátis da Epic Games Store${soFar ? " até agora" : ""}`,
    descAll: (first, n) => `O histórico completo de todos os jogos que a Epic Games Store já deu de graça desde dezembro de ${first}: ${n} jogos, com as datas em que cada um ficou grátis.`,
    descYear: (year, n, soFar) => `Todos os jogos que a Epic Games Store deu de graça em ${year}${soFar ? " até agora" : ""}: ${n} jogos, mês a mês, com as datas em que cada um ficou grátis.`,
    h1All: "Lista e histórico de jogos grátis da Epic",
    h1Year: (year) => `Jogos grátis da Epic ${year}`,
    leadAll: (first, n) => `Os ${n} jogos que a Epic já deu de graça desde dezembro de ${first}, e quando cada um ficou grátis.`,
    leadYear: (year, n, soFar) => `Os ${n} jogos que a Epic Games Store deu de graça em ${year}${soFar ? " até agora" : ""}, mês a mês, e quando cada um ficou grátis.`,
    updated: (date) => `Atualizado em ${date}`,
    searchAll: (n) => `Pesquisar ${n} jogos`,
    searchYear: (n, year) => `Pesquisar ${n} jogos de ${year}`,
    searchLabel: "Pesquisar jogos", yearLabel: "Ano", allYears: "Todos os anos",
    empty: "Nenhum jogo corresponde à pesquisa.",
    all: "Todos", older: "Anteriores", byYear: "Jogos grátis por ano",
    mystery: (a) => `Procurando os de dezembro? ${a("Veja todos os jogos misteriosos de fim de ano")}`,
    nextWeek: "Próxima semana", freeNow: "Grátis agora",
    normally: (price) => `normalmente ${price}`,
    signupTitle: "Quer receber os próximos no seu e-mail?",
    signupText: "O Epic Free Games Mail envia os novos jogos grátis toda quinta-feira (o e-mail é em inglês).",
    signupLink: "Inscreva-se grátis",
    footerLead: "Jogos grátis da Epic, Steam e GOG em uma só lista:", footerLink: "Jogos de PC grátis agora",
    credits: "Imagens da Steam e da Epic Games Store. Sem vínculo com a Epic Games ou a Valve.",
    privacy: "Política de Privacidade",
    navAll: "Jogos grátis", navAdvertise: "Anuncie", navSubscribe: "Inscrever-se",
    home: "Início", freeGames: "Jogos grátis", languages: "Idiomas",
  },
  de: {
    locale: "de-DE", hreflang: "de", prefix: "/de", name: "Deutsch", og: "de_DE", dir: "ltr",
    games: plural("de-DE", { one: "# Spiel", other: "# Spiele" }),
    titleAll: (first, newest) => `Epic Gratis-Spiele: Liste und Verlauf ${first}–${newest}, alle kostenlosen Spiele im Epic Games Store`,
    titleYear: (year, n, soFar) => `Epic Gratis-Spiele ${year}: alle ${n} kostenlosen Spiele im Epic Games Store${soFar ? " bis jetzt" : ""}`,
    descAll: (first, n) => `Der komplette Verlauf aller Spiele, die der Epic Games Store seit Dezember ${first} verschenkt hat: ${n} Spiele, mit den Daten, an denen jedes gratis war.`,
    descYear: (year, n, soFar) => `Alle Spiele, die der Epic Games Store ${year}${soFar ? " bisher" : ""} verschenkt hat: ${n} Spiele, Monat für Monat, mit den Daten, an denen jedes gratis war.`,
    h1All: "Epic Gratis-Spiele: Liste und Verlauf",
    h1Year: (year) => `Epic Gratis-Spiele ${year}`,
    leadAll: (first, n) => `Alle ${n} Spiele, die Epic seit Dezember ${first} verschenkt hat, und wann jedes gratis war.`,
    leadYear: (year, n, soFar) => `Alle ${n} Spiele, die der Epic Games Store ${year}${soFar ? " bisher" : ""} verschenkt hat, Monat für Monat, und wann jedes gratis war.`,
    updated: (date) => `Aktualisiert am ${date}`,
    searchAll: (n) => `${n} Spiele durchsuchen`,
    searchYear: (n, year) => `${n} Spiele aus ${year} durchsuchen`,
    searchLabel: "Spiele durchsuchen", yearLabel: "Jahr", allYears: "Alle Jahre",
    empty: "Kein Spiel passt zu dieser Suche.",
    all: "Alle", older: "Ältere", byYear: "Gratis-Spiele nach Jahr",
    mystery: (a) => `Suchst du die aus dem Dezember? ${a("Alle Mystery-Spiele zu den Feiertagen")}`,
    nextWeek: "Nächste Woche", freeNow: "Jetzt gratis",
    normally: (price) => `sonst ${price}`,
    signupTitle: "Die nächsten direkt ins Postfach?",
    signupText: "Epic Free Games Mail schickt dir jeden Donnerstag die neuen Gratis-Spiele (die E-Mail ist auf Englisch).",
    signupLink: "Kostenlos anmelden",
    footerLead: "Gratis-Spiele von Epic, Steam und GOG in einer Liste:", footerLink: "Kostenlose PC-Spiele jetzt",
    credits: "Bilder von Steam und dem Epic Games Store. Nicht mit Epic Games oder Valve verbunden.",
    privacy: "Datenschutz",
    navAll: "Gratis-Spiele", navAdvertise: "Werbung", navSubscribe: "Abonnieren",
    home: "Startseite", freeGames: "Gratis-Spiele", languages: "Sprachen",
  },
  tr: {
    locale: "tr-TR", hreflang: "tr", prefix: "/tr", name: "Türkçe", og: "tr_TR", dir: "ltr",
    games: plural("tr-TR", { other: "# oyun" }),
    titleAll: (first, newest) => `Epic Ücretsiz Oyunlar: ${first}–${newest} Listesi ve Geçmişi, Epic Games Store'daki Tüm Ücretsiz Oyunlar`,
    titleYear: (year, n, soFar) => `Epic Ücretsiz Oyunlar ${year}: Epic Games Store'daki ${soFar ? "Şimdiye Kadarki " : ""}${n} Ücretsiz Oyun`,
    descAll: (first, n) => `Epic Games Store'un Aralık ${first} tarihinden beri ücretsiz verdiği tüm oyunların eksiksiz geçmişi: ${n} oyun ve her birinin ücretsiz olduğu tarihler.`,
    descYear: (year, n, soFar) => `Epic Games Store'un ${year} yılında${soFar ? " şimdiye kadar" : ""} ücretsiz verdiği tüm oyunlar: ay ay ${n} oyun ve her birinin ücretsiz olduğu tarihler.`,
    h1All: "Epic ücretsiz oyunlar listesi ve geçmişi",
    h1Year: (year) => `Epic ücretsiz oyunlar ${year}`,
    leadAll: (first, n) => `Epic'in Aralık ${first} tarihinden beri ücretsiz verdiği ${n} oyunun tamamı ve her birinin ne zaman ücretsiz olduğu.`,
    leadYear: (year, n, soFar) => `Epic Games Store'un ${year} yılında${soFar ? " şimdiye kadar" : ""} ücretsiz verdiği ${n} oyunun tamamı, ay ay, ve her birinin ne zaman ücretsiz olduğu.`,
    updated: (date) => `Güncellendi: ${date}`,
    searchAll: (n) => `${n} oyun içinde ara`,
    searchYear: (n, year) => `${year} yılındaki ${n} oyun içinde ara`,
    searchLabel: "Oyun ara", yearLabel: "Yıl", allYears: "Tüm yıllar",
    empty: "Bu aramayla eşleşen oyun yok.",
    all: "Tümü", older: "Daha eski", byYear: "Yıllara göre ücretsiz oyunlar",
    mystery: (a) => `Aralık oyunlarını mı arıyorsun? ${a("Tüm yılbaşı gizemli oyunlarını gör")}`,
    nextWeek: "Gelecek hafta", freeNow: "Şu an ücretsiz",
    normally: (price) => `normalde ${price}`,
    signupTitle: "Sıradakileri e-postanla almak ister misin?",
    signupText: "Epic Free Games Mail her perşembe yeni ücretsiz oyunları gönderir (e-posta İngilizcedir).",
    signupLink: "Ücretsiz abone ol",
    footerLead: "Epic, Steam ve GOG'daki ücretsiz oyunlar tek listede:", footerLink: "Şu an ücretsiz PC oyunları",
    credits: "Görseller Steam ve Epic Games Store'dan. Epic Games veya Valve ile bağlantılı değildir.",
    privacy: "Gizlilik Politikası",
    navAll: "Ücretsiz oyunlar", navAdvertise: "Reklam", navSubscribe: "Abone ol",
    home: "Ana sayfa", freeGames: "Ücretsiz oyunlar", languages: "Diller",
  },
  pl: {
    locale: "pl-PL", hreflang: "pl", prefix: "/pl", name: "Polski", og: "pl_PL", dir: "ltr",
    games: plural("pl-PL", { one: "# gra", few: "# gry", many: "# gier", other: "# gry" }),
    titleAll: (first, newest) => `Darmowe gry Epic: lista i historia ${first}–${newest}, wszystkie darmowe gry w Epic Games Store`,
    titleYear(year, n, soFar) { return `Darmowe gry Epic ${year}: wszystkie rozdania${soFar ? " do tej pory" : ""} w Epic Games Store (${this.games(n)})`; },
    descAll(first, n) { return `Pełna historia wszystkich gier, które Epic Games Store rozdał za darmo od grudnia ${first}: ${this.games(n)} i daty, kiedy każda była darmowa.`; },
    descYear(year, n, soFar) { return `Wszystkie gry, które Epic Games Store rozdał za darmo w ${year} roku${soFar ? " (do tej pory)" : ""}: ${this.games(n)}, miesiąc po miesiącu, z datami rozdań.`; },
    h1All: "Darmowe gry Epic: lista i historia",
    h1Year: (year) => `Darmowe gry Epic ${year}`,
    leadAll(first, n) { return `Wszystkie gry rozdane przez Epic od grudnia ${first} (${this.games(n)}) i kiedy każda była darmowa.`; },
    leadYear(year, n, soFar) { return `Wszystkie gry rozdane przez Epic Games Store w ${year} roku${soFar ? " do tej pory" : ""} (${this.games(n)}), miesiąc po miesiącu, i kiedy każda była darmowa.`; },
    updated: (date) => `Zaktualizowano ${date}`,
    searchAll: (n) => `Szukaj wśród ${n} gier`,
    searchYear: (n, year) => `Szukaj wśród ${n} gier z ${year} roku`,
    searchLabel: "Szukaj gier", yearLabel: "Rok", allYears: "Wszystkie lata",
    empty: "Żadna gra nie pasuje do wyszukiwania.",
    all: "Wszystkie", older: "Starsze", byYear: "Darmowe gry według roku",
    mystery: (a) => `Szukasz grudniowych? ${a("Zobacz wszystkie świąteczne gry-niespodzianki")}`,
    nextWeek: "W przyszłym tygodniu", freeNow: "Teraz za darmo",
    normally: (price) => `normalnie ${price}`,
    signupTitle: "Chcesz dostawać kolejne na maila?",
    signupText: "Epic Free Games Mail co czwartek wysyła nowe darmowe gry (e-mail jest po angielsku).",
    signupLink: "Zapisz się za darmo",
    footerLead: "Darmowe gry z Epic, Steam i GOG na jednej liście:", footerLink: "Darmowe gry na PC teraz",
    credits: "Obrazy ze Steam i Epic Games Store. Brak powiązań z Epic Games i Valve.",
    privacy: "Polityka prywatności",
    navAll: "Darmowe gry", navAdvertise: "Reklama", navSubscribe: "Subskrybuj",
    home: "Strona główna", freeGames: "Darmowe gry", languages: "Języki",
  },
  ru: {
    locale: "ru-RU", hreflang: "ru", prefix: "/ru", name: "Русский", og: "ru_RU", dir: "ltr",
    games: plural("ru-RU", { one: "# игра", few: "# игры", many: "# игр", other: "# игры" }),
    titleAll: (first, newest) => `Бесплатные игры Epic: список и история ${first}–${newest}, все бесплатные игры в Epic Games Store`,
    titleYear(year, n, soFar) { return `Бесплатные игры Epic ${year}: все раздачи${soFar ? " на данный момент" : ""} в Epic Games Store (${this.games(n)})`; },
    descAll(first, n) { return `Полная история всех игр, которые Epic Games Store раздавал бесплатно с декабря ${first} года: ${this.games(n)} и даты, когда каждая была бесплатной.`; },
    descYear(year, n, soFar) { return `Все игры, которые Epic Games Store раздал бесплатно в ${year} году${soFar ? " (на данный момент)" : ""}: ${this.games(n)}, по месяцам, с датами раздач.`; },
    h1All: "Бесплатные игры Epic: список и история",
    h1Year: (year) => `Бесплатные игры Epic ${year}`,
    leadAll(first, n) { return `Все игры, которые Epic раздал с декабря ${first} года (${this.games(n)}), и когда каждая была бесплатной.`; },
    leadYear(year, n, soFar) { return `Все игры, которые Epic Games Store раздал в ${year} году${soFar ? " на данный момент" : ""} (${this.games(n)}), по месяцам, и когда каждая была бесплатной.`; },
    updated: (date) => `Обновлено ${date}`,
    searchAll: (n) => `Поиск по играм (${n})`,
    searchYear: (n, year) => `Поиск по играм ${year} года (${n})`,
    searchLabel: "Поиск игр", yearLabel: "Год", allYears: "Все годы",
    empty: "Ни одна игра не подходит под запрос.",
    all: "Все", older: "Ранее", byYear: "Бесплатные игры по годам",
    mystery: (a) => `Ищете декабрьские? ${a("Все праздничные игры-сюрпризы")}`,
    nextWeek: "На следующей неделе", freeNow: "Бесплатно сейчас",
    normally: (price) => `обычно ${price}`,
    signupTitle: "Хотите получать новые раздачи на почту?",
    signupText: "Epic Free Games Mail каждый четверг присылает новые бесплатные игры (письма на английском).",
    signupLink: "Подписаться бесплатно",
    footerLead: "Бесплатные игры Epic, Steam и GOG в одном списке:", footerLink: "Бесплатные игры для ПК сейчас",
    credits: "Изображения из Steam и Epic Games Store. Не связан с Epic Games или Valve.",
    privacy: "Политика конфиденциальности",
    navAll: "Бесплатные игры", navAdvertise: "Реклама", navSubscribe: "Подписаться",
    home: "Главная", freeGames: "Бесплатные игры", languages: "Языки",
  },
  ar: {
    // Western digits, as most Arabic game sites use, so years and prices read the same as in game names.
    locale: "ar-u-nu-latn", hreflang: "ar", prefix: "/ar", name: "العربية", og: "ar_AR", dir: "rtl",
    games: plural("ar", { zero: "لا ألعاب", one: "لعبة واحدة", two: "لعبتان", few: "# ألعاب", many: "# لعبة", other: "# لعبة" }),
    titleAll: (first, newest) => `ألعاب Epic المجانية: القائمة والسجل ${first}–${newest}، كل الألعاب المجانية على متجر Epic Games`,
    titleYear(year, n, soFar) { return `ألعاب Epic المجانية ${year}: كل الألعاب المجانية${soFar ? " حتى الآن" : ""} على متجر Epic Games (${this.games(n)})`; },
    descAll(first, n) { return `السجل الكامل لكل الألعاب التي قدّمها متجر Epic Games مجانًا منذ ديسمبر ${first}: ${this.games(n)}، مع تواريخ إتاحة كل لعبة مجانًا.`; },
    descYear(year, n, soFar) { return `كل الألعاب التي قدّمها متجر Epic Games مجانًا في ${year}${soFar ? " حتى الآن" : ""}: ${this.games(n)}، شهرًا بشهر، مع تواريخ إتاحة كل لعبة مجانًا.`; },
    h1All: "قائمة ألعاب Epic المجانية وسجلها",
    h1Year: (year) => `ألعاب Epic المجانية ${year}`,
    leadAll(first, n) { return `كل الألعاب التي قدّمتها Epic مجانًا منذ ديسمبر ${first} (${this.games(n)})، ومتى كانت كل لعبة مجانية.`; },
    leadYear(year, n, soFar) { return `كل الألعاب التي قدّمها متجر Epic Games مجانًا في ${year}${soFar ? " حتى الآن" : ""} (${this.games(n)})، شهرًا بشهر، ومتى كانت كل لعبة مجانية.`; },
    updated: (date) => `آخر تحديث: ${date}`,
    searchAll: (n) => `ابحث بين الألعاب (${n})`,
    searchYear: (n, year) => `ابحث بين ألعاب ${year} (${n})`,
    searchLabel: "ابحث عن الألعاب", yearLabel: "السنة", allYears: "كل السنوات",
    empty: "لا توجد ألعاب تطابق البحث.",
    all: "الكل", older: "أقدم", byYear: "الألعاب المجانية حسب السنة",
    mystery: (a) => `تبحث عن ألعاب ديسمبر؟ ${a("شاهد كل ألعاب العطلات الغامضة")}`,
    nextWeek: "الأسبوع القادم", freeNow: "مجانية الآن",
    normally: (price) => `سعرها عادةً ${price}`,
    signupTitle: "هل تريد أن تصلك الألعاب القادمة بالبريد؟",
    signupText: "يرسل لك Epic Free Games Mail الألعاب المجانية الجديدة كل خميس (الرسائل باللغة الإنجليزية).",
    signupLink: "اشترك مجانًا",
    footerLead: "الألعاب المجانية على Epic وSteam وGOG في قائمة واحدة:", footerLink: "ألعاب PC المجانية الآن",
    credits: "الصور من Steam ومتجر Epic Games. لا علاقة لنا بـ Epic Games أو Valve.",
    privacy: "سياسة الخصوصية",
    navAll: "الألعاب المجانية", navAdvertise: "الإعلان", navSubscribe: "اشترك",
    home: "الرئيسية", freeGames: "الألعاب المجانية", languages: "اللغات",
  },
  hi: {
    locale: "hi-IN", hreflang: "hi", prefix: "/hi", name: "हिन्दी", og: "hi_IN", dir: "ltr",
    games: plural("hi-IN", { other: "# गेम" }),
    titleAll: (first, newest) => `Epic फ्री गेम्स: ${first}–${newest} की सूची और इतिहास, Epic Games Store के सभी फ्री गेम`,
    titleYear: (year, n, soFar) => `Epic फ्री गेम्स ${year}: Epic Games Store के सभी ${n} फ्री गेम${soFar ? " (अब तक)" : ""}`,
    descAll: (first, n) => `दिसंबर ${first} से Epic Games Store ने जितने भी गेम मुफ्त में दिए, उन सबका पूरा इतिहास: ${n} गेम, और हर गेम किन तारीखों में फ्री था।`,
    descYear: (year, n, soFar) => `${year} में${soFar ? " अब तक" : ""} Epic Games Store ने जितने गेम मुफ्त में दिए: ${n} गेम, महीने-दर-महीने, और हर गेम किन तारीखों में फ्री था।`,
    h1All: "Epic फ्री गेम्स की सूची और इतिहास",
    h1Year: (year) => `Epic फ्री गेम्स ${year}`,
    leadAll: (first, n) => `दिसंबर ${first} से Epic ने जो ${n} गेम मुफ्त में दिए, वे सब, और हर गेम कब फ्री था।`,
    leadYear: (year, n, soFar) => `${year} में${soFar ? " अब तक" : ""} Epic Games Store ने जो ${n} गेम मुफ्त में दिए, महीने-दर-महीने, और हर गेम कब फ्री था।`,
    updated: (date) => `अपडेट किया गया: ${date}`,
    searchAll: (n) => `${n} गेम में खोजें`,
    searchYear: (n, year) => `${year} के ${n} गेम में खोजें`,
    searchLabel: "गेम खोजें", yearLabel: "साल", allYears: "सभी साल",
    empty: "इस खोज से कोई गेम नहीं मिला।",
    all: "सभी", older: "पुराने", byYear: "साल के अनुसार फ्री गेम",
    mystery: (a) => `दिसंबर वाले गेम ढूंढ रहे हैं? ${a("छुट्टियों के सभी मिस्ट्री गेम देखें")}`,
    nextWeek: "अगले हफ्ते", freeNow: "अभी फ्री",
    normally: (price) => `आम तौर पर ${price}`,
    signupTitle: "अगले गेम सीधे अपने ईमेल में चाहिए?",
    signupText: "Epic Free Games Mail हर गुरुवार नए फ्री गेम भेजता है (ईमेल अंग्रेज़ी में है)।",
    signupLink: "मुफ्त में साइन अप करें",
    footerLead: "Epic, Steam और GOG के फ्री गेम एक ही सूची में:", footerLink: "अभी फ्री PC गेम",
    credits: "तस्वीरें Steam और Epic Games Store से। Epic Games या Valve से कोई संबंध नहीं।",
    privacy: "प्राइवेसी पॉलिसी",
    navAll: "फ्री गेम", navAdvertise: "विज्ञापन", navSubscribe: "सब्सक्राइब करें",
    home: "होम", freeGames: "फ्री गेम", languages: "भाषाएं",
  },
  zh: {
    locale: "zh-CN", hreflang: "zh-Hans", prefix: "/zh", name: "简体中文", og: "zh_CN", dir: "ltr",
    games: plural("zh-CN", { other: "# 款游戏" }),
    titleAll: (first, newest) => `Epic 免费游戏列表与历史（${first}–${newest}）：Epic Games Store 所有免费游戏`,
    titleYear: (year, n, soFar) => `${year} 年 Epic 免费游戏：Epic Games Store ${soFar ? "至今" : "全年"}全部 ${n} 款免费游戏`,
    descAll: (first, n) => `自 ${first} 年 12 月以来 Epic Games Store 送出的所有免费游戏的完整记录：共 ${n} 款，并列出每款游戏的免费日期。`,
    descYear: (year, n, soFar) => `Epic Games Store 在 ${year} 年${soFar ? "至今" : ""}送出的所有免费游戏：共 ${n} 款，按月份排列，并列出每款游戏的免费日期。`,
    h1All: "Epic 免费游戏列表与历史",
    h1Year: (year) => `${year} 年 Epic 免费游戏`,
    leadAll: (first, n) => `自 ${first} 年 12 月以来 Epic 送出的全部 ${n} 款游戏，以及每款游戏的免费时间。`,
    leadYear: (year, n, soFar) => `Epic Games Store 在 ${year} 年${soFar ? "至今" : ""}送出的全部 ${n} 款游戏，按月份排列，以及每款游戏的免费时间。`,
    updated: (date) => `更新于 ${date}`,
    searchAll: (n) => `搜索 ${n} 款游戏`,
    searchYear: (n, year) => `搜索 ${year} 年的 ${n} 款游戏`,
    searchLabel: "搜索游戏", yearLabel: "年份", allYears: "所有年份",
    empty: "没有符合搜索条件的游戏。",
    all: "全部", older: "更早", byYear: "按年份查看免费游戏",
    mystery: (a) => `在找 12 月的游戏？${a("查看所有节日神秘游戏")}`,
    nextWeek: "下周", freeNow: "现在免费",
    normally: (price) => `原价 ${price}`,
    signupTitle: "想在邮箱里收到下一批吗？",
    signupText: "Epic Free Games Mail 每周四把新的免费游戏发到你的邮箱（邮件为英文）。",
    signupLink: "免费订阅",
    footerLead: "Epic、Steam 和 GOG 的免费游戏汇总在一个列表里：", footerLink: "现在免费的 PC 游戏",
    credits: "图片来自 Steam 和 Epic Games Store。与 Epic Games 或 Valve 无关。",
    privacy: "隐私政策",
    navAll: "免费游戏", navAdvertise: "广告", navSubscribe: "订阅",
    home: "首页", freeGames: "免费游戏", languages: "语言",
  },
  ja: {
    locale: "ja-JP", hreflang: "ja", prefix: "/ja", name: "日本語", og: "ja_JP", dir: "ltr",
    games: plural("ja-JP", { other: "#本" }),
    titleAll: (first, newest) => `Epic 無料ゲーム一覧と履歴 ${first}–${newest}：Epic Games Store のすべての無料ゲーム`,
    titleYear: (year, n, soFar) => `Epic 無料ゲーム ${year}年：Epic Games Store で${soFar ? "これまでに" : ""}配布された無料ゲーム全${n}本`,
    descAll: (first, n) => `Epic Games Store が ${first}年12月から無料配布したすべてのゲームの完全な履歴：全${n}本と、それぞれが無料だった期間。`,
    descYear: (year, n, soFar) => `Epic Games Store が ${year}年${soFar ? "にこれまで" : "に"}無料配布したすべてのゲーム：全${n}本を月ごとに、それぞれが無料だった期間とともに。`,
    h1All: "Epic 無料ゲーム一覧と履歴",
    h1Year: (year) => `Epic 無料ゲーム ${year}年`,
    leadAll: (first, n) => `${first}年12月から Epic が無料配布した全${n}本のゲームと、それぞれが無料だった期間。`,
    leadYear: (year, n, soFar) => `${year}年${soFar ? "にこれまで" : "に"} Epic Games Store が無料配布した全${n}本のゲームを月ごとに、それぞれが無料だった期間とともに。`,
    updated: (date) => `更新日：${date}`,
    searchAll: (n) => `${n}本のゲームを検索`,
    searchYear: (n, year) => `${year}年の${n}本のゲームを検索`,
    searchLabel: "ゲームを検索", yearLabel: "年", allYears: "すべての年",
    empty: "検索に一致するゲームはありません。",
    all: "すべて", older: "以前", byYear: "年別の無料ゲーム",
    mystery: (a) => `12月のゲームをお探しですか？${a("年末年始のミステリーゲームをすべて見る")}`,
    nextWeek: "来週", freeNow: "現在無料",
    normally: (price) => `通常 ${price}`,
    signupTitle: "次の無料ゲームをメールで受け取りませんか？",
    signupText: "Epic Free Games Mail は毎週木曜日に新しい無料ゲームをお知らせします（メールは英語です）。",
    signupLink: "無料で登録",
    footerLead: "Epic、Steam、GOG の無料ゲームをひとつのリストで：", footerLink: "いま無料の PC ゲーム",
    credits: "画像は Steam と Epic Games Store より。Epic Games および Valve とは関係ありません。",
    privacy: "プライバシーポリシー",
    navAll: "無料ゲーム", navAdvertise: "広告掲載", navSubscribe: "登録",
    home: "ホーム", freeGames: "無料ゲーム", languages: "言語",
  },
};

const CODES = Object.keys(LANGS);

const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// The language menu in the nav bar: the current language's code behind a globe, opening links to
// this page in every language, each marked with its language for screen readers and search
// engines. Closes on a click elsewhere or Escape (the script), and works without it too.
const GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>';
function switcher(path, lang) {
  const t = LANGS[lang];
  const code = t.hreflang.split("-")[0].toUpperCase();
  return `<details class="lang-menu">
            <summary>${GLOBE}<span aria-hidden="true">${code}</span><span class="visually-hidden">${escAttr(t.languages)}: ${escAttr(t.name)}</span></summary>
            <ul>${CODES.map((c) => {
              const l = LANGS[c];
              return `<li><a href="${l.prefix}${path}" hreflang="${l.hreflang}" lang="${l.hreflang}"${c === lang ? ' aria-current="true"' : ""}>${escAttr(l.name)}</a></li>`;
            }).join("")}</ul>
          </details>
          <script>
            (function () {
              var menu = document.currentScript.previousElementSibling;
              document.addEventListener("pointerdown", function (e) { if (!menu.contains(e.target)) menu.open = false; }); // not "click": iPhones send none for a tap on the page itself
              document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); } });
            })();
          </script>`;
}

// "Jan 3 – 10, 2026" in the language's own way (English keeps page.js's "Jan 3 – Jan 10, 2026").
// Chinese and Japanese write the dates out (2026年12月31日～1月7日): Intl's ranges for them are
// always numeric (2026/12/31～2027/01/07), so those two are joined here.
const RANGE_SEP = { zh: " – ", ja: "～" };
function dateRange(lang, g) {
  const { locale } = LANGS[lang];
  const from = new Date(g.free_from);
  const until = g.free_until && new Date(g.free_until);
  if (RANGE_SEP[lang]) {
    const full = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
    if (!until) return full.format(from);
    const sameYear = from.getUTCFullYear() === until.getUTCFullYear();
    const end = sameYear ? new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "UTC" }).format(until) : full.format(until);
    return `${full.format(from)}${RANGE_SEP[lang]}${end}`;
  }
  const fmt = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return until ? fmt.formatRange(from, until) : fmt.format(from);
}

// "January 2026", capitalised where the language writes month names in lower case.
function monthName(lang, y, m) {
  const text = new Intl.DateTimeFormat(LANGS[lang].locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m, 15));
  return text.charAt(0).toLocaleUpperCase(LANGS[lang].locale) + text.slice(1);
}

const longDate = (lang, date) =>
  date.toLocaleDateString(LANGS[lang].locale, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const money = (lang, g) =>
  g.original_price ? new Intl.NumberFormat(LANGS[lang].locale, { style: "currency", currency: g.currency || "USD" }).format(g.original_price) : "";


// The other three sites, linked in the reader's language (/es/ and so on): plain links between
// the four sites, for readers and for search engines. self: this site, left out.
const SITES = [
  ["https://freegamesmail.com", "Free Games Mail"],
  ["https://epicfreegamesmail.com", "Epic Free Games Mail"],
  ["https://steamfreegamesmail.com", "Steam Free Games Mail"],
  ["https://gogfreegamesmail.com", "GOG Free Games Mail"],
];
function otherSites(self, lang, attrs = "") {
  const { prefix } = LANGS[lang];
  return SITES.filter(([url]) => url !== self).map(([url, name]) => `<a href="${url}${prefix}/"${attrs}>${name}</a>`).join(" · ");
}

module.exports = { LANGS, CODES, plural, switcher, dateRange, monthName, longDate, money, otherSites };

const entries = [
  ["the-hobbit","Hobbit","J. R. R. Tolkien",1937,"Fantastik",["fantastik","macera","klasik"],"Bilbo Baggins'in sakin yaşamı, Gandalf ve cücelerle çıktığı beklenmedik bir yolculukla değişir.",4.28,245000,"9780547928227"],
  ["lord-of-rings","Yüzüklerin Efendisi: Yüzük Kardeşliği","J. R. R. Tolkien",1954,"Fantastik",["fantastik","macera","epik"],"Orta Dünya'nın kaderini belirleyecek yüzüğü yok etmek için küçük bir yol arkadaşlığı kurulur.",4.39,510000,"9780544003415"],
  ["harry-potter","Harry Potter ve Felsefe Taşı","J. K. Rowling",1997,"Fantastik",["fantastik","macera","büyü"],"Harry, Hogwarts'taki ilk yılında büyülü bir dünyanın sırlarını ve kendi geçmişini keşfeder.",4.47,920000,"9780590353427"],
  ["mistborn","Son İmparatorluk","Brandon Sanderson",2006,"Fantastik",["fantastik","macera","büyü"],"Küllerin yağdığı bir dünyada genç Vin, baskıcı bir imparatorluğu devirecek ekibe katılır.",4.45,184000,"9780765311788"],
  ["name-of-wind","Rüzgârın Adı","Patrick Rothfuss",2007,"Fantastik",["fantastik","macera","büyü"],"Efsanevi müzisyen ve büyücü Kvothe, hayatının hikâyesini kendi ağzından anlatır.",4.52,248000,"9780756404741"],
  ["earthsea","Yerdeniz Büyücüsü","Ursula K. Le Guin",1968,"Fantastik",["fantastik","büyü","klasik"],"Genç Ged'in güç, sorumluluk ve gölgeyle yüzleştiği şiirsel bir büyüme yolculuğu.",4.07,96000,"9780547722023"],
  ["dune","Dune","Frank Herbert",1965,"Bilim Kurgu",["bilim kurgu","epik","politika"],"Paul Atreides, çöl gezegeni Arrakis'te iktidar mücadelelerinin ve kadim kehanetlerin ortasında kalır.",4.27,640000,"9780441172719"],
  ["foundation","Vakıf","Isaac Asimov",1951,"Bilim Kurgu",["bilim kurgu","klasik","uzay"],"Hari Seldon'ın öngördüğü karanlık çağı kısaltmak için bilim insanları yeni bir vakıf kurar.",4.17,210000,"9780553293357"],
  ["fahrenheit-451","Fahrenheit 451","Ray Bradbury",1953,"Bilim Kurgu",["bilim kurgu","distopya","klasik"],"Kitapların yasaklandığı bir gelecekte itfaiyeci Montag, yakmakla görevli olduğu eserleri sorgular.",4.12,295000,"9781451673319"],
  ["1984","1984","George Orwell",1949,"Bilim Kurgu",["bilim kurgu","distopya","klasik"],"Winston Smith, her düşüncenin izlendiği totaliter bir düzende gerçeğin izini sürer.",4.19,680000,"9780451524935"],
  ["handmaids-tale","Damızlık Kızın Öyküsü","Margaret Atwood",1985,"Bilim Kurgu",["bilim kurgu","distopya","dram"],"Offred, kadınların haklarının ellerinden alındığı Gilead'da hayatta kalmaya çalışır.",4.14,376000,"9780385490818"],
  ["martian","Marslı","Andy Weir",2011,"Bilim Kurgu",["bilim kurgu","macera","uzay"],"Mars'ta tek başına kalan astronot Mark Watney, eve dönmek için bilimi ve mizahı kullanır.",4.41,482000,"9780553418026"],
  ["murder-orient","Doğu Ekspresinde Cinayet","Agatha Christie",1934,"Polisiye",["polisiye","gizem","klasik"],"Hercule Poirot, lüks trende işlenen cinayetin birbirinden şüpheli yolcularını sorgular.",4.20,318000,"9780062693662"],
  ["big-sleep","Büyük Uyku","Raymond Chandler",1939,"Polisiye",["polisiye","noir","klasik"],"Özel dedektif Philip Marlowe, Los Angeles'ın karanlık sokaklarında karmaşık bir aile sırrını araştırır.",4.02,76000,"9780394758282"],
  ["girl-dragon-tattoo","Ejderha Dövmeli Kız","Stieg Larsson",2005,"Polisiye",["polisiye","gerilim","gizem"],"Gazeteci Mikael Blomkvist ve hacker Lisbeth Salander, yıllardır çözülemeyen bir kayboluşu araştırır.",4.15,410000,"9780307454546"],
  ["silent-patient","Sessiz Hasta","Alex Michaelides",2019,"Polisiye",["polisiye","gerilim","psikoloji"],"Eşini vurduktan sonra susan Alicia'nın sessizliğini çözmeye çalışan terapistin hikâyesi.",4.18,735000,"9781250301697"],
  ["hound-baskervilles","Baskerville'lerin Köpeği","Arthur Conan Doyle",1902,"Polisiye",["polisiye","gizem","klasik"],"Sherlock Holmes ve Dr. Watson, sisli fundalıklarda bir ailenin lanetini araştırır.",4.12,142000,"9780141034322"],
  ["shining","Medyum","Stephen King",1977,"Korku",["korku","psikoloji","gerilim"],"Overlook Oteli'nde kış bekçiliği yapan Jack Torrance ve ailesi, otelin karanlık geçmişiyle yüzleşir.",4.24,475000,"9780307743657"],
  ["frankenstein","Frankenstein","Mary Shelley",1818,"Korku",["korku","bilim kurgu","klasik"],"Victor Frankenstein'ın yarattığı canlı, bilim, yalnızlık ve insanlık üzerine ürpertici sorular doğurur.",3.86,198000,"9780486282114"],
  ["dracula","Drakula","Bram Stoker",1897,"Korku",["korku","gotik","klasik"],"Jonathan Harker'ın Transilvanya yolculuğu, vampir Kont Drakula'nın İngiltere'ye uzanan planını açığa çıkarır.",3.99,225000,"9780486411095"],
  ["haunting-hill-house","Tepedeki Ev","Shirley Jackson",1959,"Korku",["korku","gotik","psikoloji"],"Hill House'da araştırma yapan dört kişinin gerçeklik algısı, evin tekinsizliğiyle çözülür.",3.84,94000,"9780143039983"],
  ["mexican-gothic","Meksika Gotik","Silvia Moreno-Garcia",2020,"Korku",["korku","gotik","gizem"],"Noemí, kuzenini ziyaret ettiği izole malikanede karanlık bir aile sırrına yaklaşır.",3.78,88000,"9780525620785"],
  ["pride-prejudice","Gurur ve Önyargı","Jane Austen",1813,"Romantik",["romantik","klasik","aile"],"Elizabeth Bennet ve Fitzwilliam Darcy, ilk izlenimlerin ötesine geçmeyi öğrenir.",4.28,590000,"9780141439518"],
  ["jane-eyre","Jane Eyre","Charlotte Brontë",1847,"Romantik",["romantik","gotik","klasik"],"Jane, bağımsızlığını korurken Thornfield Hall'daki sırlarla ve Mr. Rochester'a duyduğu aşkla karşılaşır.",4.14,340000,"9780141441146"],
  ["outlander","Yabancı","Diana Gabaldon",1991,"Romantik",["romantik","tarih","macera"],"Claire Randall, 18. yüzyıl İskoçya'sına taşınan zamanda iki hayat arasında kalır.",4.25,268000,"9780440212560"],
  ["red-white-royal-blue","Kırmızı, Beyaz ve Kraliyet Mavisi","Casey McQuiston",2019,"Romantik",["romantik","mizah","çağdaş"],"Amerikan başkanının oğlu Alex ile İngiliz prensi Henry'nin rekabeti beklenmedik bir yakınlığa dönüşür.",4.12,226000,"9781250316776"],
  ["seven-husbands","Evelyn Hugo'nun Yedi Kocası","Taylor Jenkins Reid",2017,"Romantik",["romantik","dram","ün"],"Yaşlanan Hollywood yıldızı Evelyn Hugo, sansasyonel hayatının gerçeklerini genç bir gazeteciye anlatır.",4.36,550000,"9781501161933"],
  ["three-musketeers","Üç Silahşorlar","Alexandre Dumas",1844,"Macera",["macera","tarih","klasik"],"D'Artagnan ve üç silahşor, Fransa'da dostluk ve cesaretle tehlikeli entrikalara karşı durur.",4.10,174000,"9780140449266"],
  ["treasure-island","Define Adası","Robert Louis Stevenson",1883,"Macera",["macera","korsan","klasik"],"Jim Hawkins, efsanevi define haritasının peşinde tehlikeli bir deniz yolculuğuna çıkar.",3.83,155000,"9780141321004"],
  ["life-of-pi","Pi'nin Yaşamı","Yann Martel",2001,"Macera",["macera","dram","felsefe"],"Pasifik'te filikada bir Bengal kaplanıyla mahsur kalan Pi'nin hayatta kalma öyküsü.",3.94,310000,"9780156027328"],
  ["into-wild","Yabana Doğru","Jon Krakauer",1996,"Macera",["macera","biyografi","doğa"],"Christopher McCandless'ın Alaska'nın vahşi doğasına uzanan gerçek yolculuğunu anlatır.",3.97,250000,"9780385486804"],
  ["name-rose","Gülün Adı","Umberto Eco",1980,"Tarih",["tarih","polisiye","klasik"],"Orta Çağ manastırındaki gizemli ölümleri keşiş William ve çırağı Adso araştırır.",4.11,190000,"9780156001311"],
  ["book-thief","Kitap Hırsızı","Markus Zusak",2005,"Tarih",["tarih","dram","savaş"],"Nazi Almanyası'nda genç Liesel, kitapların ve kelimelerin gücünü keşfeder.",4.37,670000,"9780375842207"],
  ["pillars-earth","Yeryüzü Sütunları","Ken Follett",1989,"Tarih",["tarih","dram","epik"],"12. yüzyıl İngiltere'sinde bir katedralin inşası, kuşaklar boyunca süren mücadelelere sahne olur.",4.30,215000,"9780451166890"],
  ["educated","Educated: Kendine Ait Bir Eğitim","Tara Westover",2018,"Psikoloji",["psikoloji","biyografi","aile"],"Dağlarda büyüyen Tara'nın, kendi çabasıyla eğitime ve yeni bir yaşama ulaşma hikâyesi.",4.47,480000,"9780399590504"],
  ["man-search-meaning","İnsanın Anlam Arayışı","Viktor E. Frankl",1946,"Psikoloji",["psikoloji","felsefe","biyografi"],"Psikiyatrist Frankl, toplama kampı deneyiminden yola çıkarak anlamın hayatta kalmadaki rolünü inceler.",4.37,515000,"9780807014271"],
  ["thinking-fast","Hızlı ve Yavaş Düşünme","Daniel Kahneman",2011,"Psikoloji",["psikoloji","bilim","davranış"],"Nobel ödüllü psikolog, kararlarımızı şekillendiren hızlı ve yavaş düşünme sistemlerini açıklar.",4.17,330000,"9780374533557"],
  ["atomic-habits","Atomik Alışkanlıklar","James Clear",2018,"Kişisel Gelişim",["kişisel gelişim","alışkanlık","psikoloji"],"Küçük ve sürdürülebilir davranış değişiklikleriyle kalıcı alışkanlıklar oluşturmanın yöntemleri.",4.35,720000,"9780735211292"],
  ["mans-search","İknanın Psikolojisi","Robert B. Cialdini",1984,"Kişisel Gelişim",["kişisel gelişim","psikoloji","iletişim"],"Cialdini, ikna ilkelerini ve bu ilkelerin günlük kararlardaki etkisini araştırır.",4.21,225000,"9780061241895"],
  ["little-prince","Küçük Prens","Antoine de Saint-Exupéry",1943,"Dram",["dram","klasik","felsefe"],"Bir pilotun çölde karşılaştığı Küçük Prens, sevgi ve sorumluluk üzerine unutulmaz sorular sorar.",4.32,900000,"9780156012195"],
  ["kite-runner","Uçurtma Avcısı","Khaled Hosseini",2003,"Dram",["dram","aile","tarih"],"Emir, çocukluk dostuna karşı işlediği ihanetin yüküyle yüzleşmek için Afganistan'a döner.",4.34,610000,"9781594631931"]
];

export const CATEGORIES = ["Fantastik", "Bilim Kurgu", "Polisiye", "Korku", "Romantik", "Macera", "Tarih", "Psikoloji", "Kişisel Gelişim", "Dram"];

export const BOOKS = entries.map(([id, title, author, year, category, tags, description, rating, ratingCount, isbn]) => ({
  id, title, author, year, category, tags, description, rating, ratingCount, isbn,
  cover: `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`,
  addedAt: new Date(Date.UTC(year, 0, 1)).toISOString()
}));

let activeBooks = BOOKS;

export function setBooks(books) {
  if (!Array.isArray(books)) throw new TypeError("Book catalog must be an array.");
  activeBooks = books;
}

export function getBooks() {
  return activeBooks;
}

export function getBook(id) {
  return getBooks().find(book => book.id === id);
}


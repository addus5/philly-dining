$ErrorActionPreference = "Stop"

$outDir = "C:\Users\Justin\.gemini\antigravity\scratch\philly-restaurant-rankings"
$outPath = Join-Path $outDir "Philadelphia_Restaurant_Rankings_2026.xlsx"

if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

function To-ExcelColor {
    param([int]$R, [int]$G, [int]$B)
    return ($B * 65536) + ($G * 256) + $R
}

$aAcute = [char]0x00E1
$uGrave = [char]0x00F9
$aGrave = [char]0x00E0
$capAGrave = [char]0x00C0

function New-Rest {
    param(
        [string]$Restaurant,
        [string]$Cuisine,
        [string]$Price,
        [string]$Neighborhood,
        [string]$Eater38,
        [string]$Michelin,
        $PhillyMag,
        [string]$JamesBeard,
        [string]$CraigLaban,
        [string]$Address,
        [string]$Website,
        [string]$Description
    )
    return [PSCustomObject]@{
        Restaurant   = $Restaurant
        Cuisine      = $Cuisine
        Price        = $Price
        Neighborhood = $Neighborhood
        Eater38      = $Eater38
        Michelin     = $Michelin
        PhillyMag    = $PhillyMag
        JamesBeard   = $JamesBeard
        CraigLaban   = $CraigLaban
        Address      = $Address
        Website      = $Website
        Description  = $Description
    }
}

$restaurants = @(
    (New-Rest "Friday Saturday Sunday" "Contemporary American" '$$$$' "Rittenhouse" "Yes" "1 Star" 5 "Finalist" "Yes" "261 S 21st St, Philadelphia, PA 19103" "https://www.fridaysaturdaysunday.com/" "Chef Chad and Hanna Williams's Michelin-starred Rittenhouse flagship serving a refined multi-course tasting menu upstairs and an acclaimed cocktail bar with ${aGrave} la carte plates downstairs."),
    (New-Rest "Provenance" "Contemporary French" '$$$$' "Society Hill" "Yes" "1 Star" 16 "-" "-" "408 S 2nd St, Philadelphia, PA 19147" "https://provenancephl.com/" "Intimate Society Hill tasting-menu restaurant earning One Michelin Star for Chef Nicholas Bazik's ~20-course French-technique progression with subtle Korean influences."),
    (New-Rest "Kalaya" "Southern Thai" '$$$' "Fishtown" "Yes" "Selected" 1 "Winner" "Yes" "4 W Palmer St, Philadelphia, PA 19125" "https://kalayaphilly.com/" "James Beard Award-winning Chef Nok Suntaranon's vibrant Fishtown powerhouse celebrating bold, fiery Southern Thai curries, handmade dumplings, and whole roasted fish."),
    (New-Rest "Honeysuckle" "African Diaspora / American" '$$$$' "Poplar" "Yes" "Selected" 2 "Finalist" "-" "631 N Broad St, Philadelphia, PA 19123" "https://www.honeysucklephl.com/" "Omar Tate and Cybille St. Aude-Tate's North Broad dining room exploring American cuisine through the African diaspora via both an ambitious tasting menu and bar plates."),
    (New-Rest "Ambra" "Contemporary Italian" '$$$$' "Queen Village" "Yes" "Selected" 4 "-" "-" "705 S 4th St, Philadelphia, PA 19147" "https://www.ambraphilly.com/" "Ultra-intimate Queen Village Italian dining room offering an indulgent multi-course tasting menu with curated wine pairings from Marina de Oliveira and Chris D'Ambro."),
    (New-Rest "Illata" "New American / Italian-ish" '$$$$' "Graduate Hospital" "Yes" "Selected" 7 "-" "Yes" "2241 Grays Ferry Ave, Philadelphia, PA 19146" "https://www.illataphl.com/" "Seasonal, creative Graduate Hospital BYOB by Chef Aaron Randi prized for house-made sourdough, inventive pastas, and bold small plates."),
    (New-Rest "Vetri Cucina" "Contemporary Italian" '$$$$' "Midtown Village" "Yes" "Selected" 8 "-" "Yes" "1312 Spruce St, Philadelphia, PA 19107" "https://vetricucina.com/" "Marc Vetri's legendary Midtown Village townhouse restaurant serving a landmark contemporary Italian tasting menu featuring sweet onion crepes and hand-rolled pastas."),
    (New-Rest "Zahav" "Israeli" '$$$$' "Society Hill" "Yes" "Selected" 10 "-" "-" "237 St. James Pl, Philadelphia, PA 19106" "https://www.zahavrestaurant.com/" "Michael Solomonov and Steve Cook's iconic Society Hill Israeli restaurant famed for wood-fired laffa, silky hummus, salatim, and pomegranate-braised lamb shoulder."),
    (New-Rest "Pietramala" "Vegan / Plant-Based" '$$$' "Northern Liberties" "Yes" "Selected" 13 "Semifinalist" "-" "614 N 2nd St, Philadelphia, PA 19123" "https://www.pietramalaphl.com/" "Northern Liberties fine dining spot by Chef Ian Graye showcasing hyper-seasonal, plant-based Pennsylvania farm cuisine (inaugural 2025 Michelin Green Star honoree)."),
    (New-Rest "Royal Sushi & Izakaya" "Japanese / Sushi & Izakaya" '$$' "Queen Village" "Yes" "Bib Gourmand" 9 "Winner" "-" "780 S 2nd St, Philadelphia, PA 19147" "https://royalizakaya.com/" "Queen Village dual concept combining a lively walk-in Japanese izakaya up front with Chef Jesse Ito's coveted back-room sushi omakase counter."),
    (New-Rest "Little Water" "Seafood / American" '$$$' "Rittenhouse" "Yes" "Selected" 19 "Semifinalist" "-" "261 S 20th St, Philadelphia, PA 19103" "https://www.littlewaterphl.com/" "Coastal seafood restaurant and raw bar in Rittenhouse pairing pristine shellfish and Southern-inflected fish dishes with sharp cocktails and wine."),
    (New-Rest "My Loup" "Modern French" '$$$' "Rittenhouse" "Yes" "Selected" 32 "-" "Yes" "2005 Walnut St, Philadelphia, PA 19103" "https://www.myloupphl.com/" "Chefs Amanda Shulman and Alex Kemp's lively Rittenhouse French-American gastropub offering rich, playful bistro cooking and walk-in bar seating."),
    (New-Rest "Mish Mish" "Mediterranean" '$$' "East Passyunk" "Yes" "Selected" 36 "-" "-" "1046 Tasker St, Philadelphia, PA 19148" "https://www.mishmishphilly.com/" "Cozy East Passyunk Mediterranean bistro and natural wine hangout serving wood-grilled plates, bright vegetable dishes, and convivial small plates."),
    (New-Rest "Her Place Supper Club" "Contemporary / European" '$$$$' "Rittenhouse" "-" "1 Star" 15 "Finalist" "-" "1740 Sansom St, Philadelphia, PA 19103" "https://www.herplacephilly.com/" "Chef Amanda Shulman's intimate, One-Michelin-Star Rittenhouse supper club presenting a joyful, biweekly rotating French-Italian-Jewish prix fixe menu."),
    (New-Rest "Meetinghouse" "New American / Tavern" '$$' "Kensington" "Yes" "-" 11 "-" "-" "2331 E Cumberland St, Philadelphia, PA 19125" "https://www.meetinghousebeer.com/" "Warm Kensington corner tavern pouring house-brewed beers alongside elevated comfort classics like roast beef sandwiches, turkey cutlets, and crab dip."),
    (New-Rest "Am$aAcute" "Mexican" '$$$' "Kensington" "Yes" "-" 18 "Semifinalist" "Yes" "101 W Oxford St, Philadelphia, PA 19122" "https://amaphl.com/" "Chef Frankie Ramirez's stylish Kensington/Fishtown dining room highlighting wood-fired Mexico City-inspired plates, seasonal tlayudas, and agave cocktails."),
    (New-Rest "Tequila's and La Jefa" "Mexican" '$$$' "Rittenhouse" "Yes" "-" 21 "Semifinalist" "-" "1605 Latimer St, Philadelphia, PA 19103" "https://www.tequilasphilly.com/" "Historic Rittenhouse destination pairing elevated Guadalajaran dining in Tequila's front room with La Jefa's all-day cafe and cocktail bar in back (ranked #21 on Philly Mag as La Jefa)."),
    (New-Rest "Laser Wolf" "Israeli / Middle Eastern" '$$' "Kensington" "-" "Selected" 17 "-" "-" "1301 N Howard St, Philadelphia, PA 19122" "https://www.laserwolfphilly.com/" "Kensington Israeli skewer house by CookNSolo serving charcoal-grilled meats and seafood with bottomless family-style hummus, salatim, and brown sugar soft serve."),
    (New-Rest "Roxanne" "Creative / New American" '$$$' "Queen Village" "-" "Selected" 12 "-" "-" "607 S 2nd St, Philadelphia, PA 19147" "https://roxannephilly.com/" "Chef Alexandra Holt's boldly creative Queen Village dining room serving playful, boundary-pushing ${aGrave} la carte fine dining in an intimate setting."),
    (New-Rest "Little Fish" "Seafood" '$$$' "Bella Vista" "Yes" "-" 33 "-" "-" "746 S 6th St, Philadelphia, PA 19147" "https://www.littlefishbyob.com/" "Refined Bella Vista seafood BYOB by Chef Jacob Trinh offering a five-course prix fixe and weeknight ${aGrave} la carte menu with bright Asian accents."),
    (New-Rest "Angelo's Pizzeria" "Pizza / Cheesesteaks" '$' "Bella Vista" "Yes" "Bib Gourmand" "-" "-" "-" "736 S 9th St, Philadelphia, PA 19147" "https://angelosphl.com/" "Cash-only South Philly cult icon earning a Michelin Bib Gourmand for blistered sourdough pizzas and cheesesteaks on house-baked seeded rolls."),
    (New-Rest "Tabachoy" "Filipino" '$$' "Bella Vista" "Yes" "-" 38 "-" "-" "932 S 10th St, Philadelphia, PA 19147" "https://www.tabachoyphilly.com/" "Chef Chance Anies's beloved Bella Vista Filipino BYOB serving soulful plates like crispy lumpia, pork sisig, and slow-braised beef shank."),
    (New-Rest "River Twice" "Contemporary / Seafood" '$$$$' "East Passyunk" "-" "Selected" 22 "-" "-" "1601 E Passyunk Ave, Philadelphia, PA 19148" "https://www.rivertwicerestaurant.com/" "Chef Randy Rucker's East Passyunk modern American and seafood restaurant featuring a meticulous four-course seasonal prix fixe and a famed Monday burger."),
    (New-Rest "Sang Kee Peking Duck House" "Chinese" '$$' "Chinatown" "Yes" "-" 42 "-" "-" "238 N 9th St, Philadelphia, PA 19107" "https://www.sangkeechinatown.com/" "Long-standing Chinatown institution prized for glossy Peking duck, Hong Kong-style roast meats, wonton noodle soups, and classic Cantonese dishes."),
    (New-Rest "Southwark" "Modern Italian / Mediterranean" '$$$' "Queen Village" "-" "Selected" 30 "-" "-" "701 S 4th St, Philadelphia, PA 19147" "https://southwarkrestaurantphilly.com/" "Charming Queen Village neighborhood bar and restaurant serving handmade pastas, seasonal modern Italian-Mediterranean fare, and classic cocktails."),
    (New-Rest "Cafe Nhan" "Vietnamese" '$' "South Philly" "Yes" "-" 48 "-" "-" "1606 W Passyunk Ave, Philadelphia, PA 19145" "https://www.instagram.com/cafenhanphilly/" "Family-run South Philly Vietnamese standout celebrated for deeply aromatic pho, spicy lemongrass bun bo Hue, and crispy fish-sauce chicken wings."),
    (New-Rest "El Chingon" "Mexican" '$$' "East Passyunk" "-" "Bib Gourmand" 29 "-" "-" "1524 S 10th St, Philadelphia, PA 19147" "https://www.elchingonphilly.com/" "Chef Carlos Aparicio's Michelin Bib Gourmand Pueblan kitchen serving standout cemitas, sourdough tortillas, and tacos in East Passyunk and Fishtown."),
    (New-Rest "Forsythia" "French" '$$$' "Old City" "-" "Selected" 40 "-" "-" "233 Chestnut St, Philadelphia, PA 19106" "https://www.forsythiaphilly.com/" "Chef Christopher Kearse's polished yet relaxed Old City French bistro pairing classic Gallic technique with seasonal contemporary plates and cocktails."),
    (New-Rest "Mawn" "Cambodian" '$$$' "Bella Vista" "-" "-" 3 "-" "-" "764 S 9th St, Philadelphia, PA 19147" "https://mawnphilly.com/" "Chef Phila Lorn's 32-seat Bella Vista Cambodian noodle house and BYOB delivering electric Khmer flavors, khao soi, and inventive seasonal specials."),
    (New-Rest "A.Kitchen + Bar" "New American" '$$' "Rittenhouse" "Yes" "-" "-" "-" "-" "135 S 18th St, Philadelphia, PA 19103" "https://akitchenandbar.com/" "Rittenhouse Square contemporary American bistro and acclaimed wine destination known for seasonal plates, raw bar selections, and standout brunch."),
    (New-Rest "Banshee" "Modern American / Bistro" '$$' "Graduate Hospital" "Yes" "-" "-" "-" "-" "1600 South St, Philadelphia, PA 19146" "https://www.bansheephl.com/" "Lively South Street modern American bistro and Mediterranean-leaning wine bar from Shawn Darragh and Ben Puchowitz serving tartares, flatbreads, and steaks."),
    (New-Rest "Blue Corn Restaurant and Bar" "Mexican" '$$' "Bella Vista" "Yes" "-" "-" "-" "-" "940 S 9th St, Philadelphia, PA 19147" "https://www.bluecornmexphilly.com/" "Bustling cash-only Italian Market Mexican favorite loved for house-nixtamalized tortillas, fresh ceviches, fried fish tacos, and craft margaritas."),
    (New-Rest "Bomb Bomb Bar" "Italian-American" '$$' "South Philly" "Yes" "-" "-" "-" "Yes" "1026 Wolf St, Philadelphia, PA 19148" "https://bombbombbar.com/" "Old-school South Philly Italian-American tavern and sports bar serving comforting red-sauce classics, clams casino, and a generous vintage prix fixe."),
    (New-Rest "Cerveau" "Pizza" '$$' "Callowhill" "Yes" "-" "-" "-" "-" "990 Spring Garden St, Ste 102, Philadelphia, PA 19123" "https://cerveauphilly.com/" "Callowhill pizzeria and full bar by Chef Joe Hunter turning out crisp thin-crust sourdough pies with creative toppings alongside pastas and starters."),
    (New-Rest "Dim Sum Garden" "Chinese / Shanghainese" '$$' "Chinatown" "Yes" "-" "-" "-" "-" "1024 Race St, Philadelphia, PA 19107" "https://dimsumgardenphilly.com/" "Chinatown staple famed for handmade Shanghainese xiao long bao soup dumplings, pan-fried buns, noodles, and a lively full bar."),
    (New-Rest "Doro Bet" "Ethiopian" '$$' "West Philly" "Yes" "-" "-" "-" "-" "4533 Baltimore Ave, Philadelphia, PA 19143" "https://www.alifamilyrestaurants.com/doro-bet" "West Philly Ethiopian fried chicken spot serving halal, gluten-free teff-flour chicken tossed in spicy awaze or savory alicha glaze."),
    (New-Rest "Emilia" "Regional Italian" '$$$' "East Kensington" "Yes" "-" "-" "-" "-" "2406 Frankford Ave, Philadelphia, PA 19125" "https://www.emiliaphilly.com/" "Chef Greg Vernick's East Kensington regional Italian restaurant showcasing wood-fired porchetta ribs, classic pastas, and Italian wines."),
    (New-Rest "Hardena" "Indonesian" '$' "Point Breeze" "Yes" "-" "-" "-" "-" "1754 S Hicks St, Philadelphia, PA 19145" "https://hardenapa.com/" "Beloved Point Breeze Indonesian steam-table institution serving rotating Javanese and Sumatran specialties like beef rendang, collard greens, and corn fritters."),
    (New-Rest "Heavy Metal Sausage Co." "Sandwiches / Charcuterie" '$$' "South Philly" "Yes" "-" "-" "-" "-" "1527 W Porter St, Philadelphia, PA 19145" "https://www.heavymetalsausage.com/" "South Philly artisan butcher shop and daytime counter prized for house-made sausages, salumi, towering lunch hoagies, and weekend Sunday Sugo takeout."),
    (New-Rest "Irwin's" "Sicilian / Italian" '$$$' "East Passyunk" "Yes" "-" "-" "-" "-" "800 Mifflin St, Philadelphia, PA 19148" "https://www.irwinsupstairs.com/" "Chef Michael Ferreri's stylish Sicilian restaurant perched atop South Philly's Bok Building with skyline views, handmade pastas, and natural wines."),
    (New-Rest "Kim's Restaurant" "Korean BBQ" '$$' "Olney" "Yes" "-" "-" "-" "-" "5955 N 5th St, Philadelphia, PA 19120" "https://www.google.com/maps/search/?api=1&query=Kim%27s+Restaurant+5955+N+5th+St+Philadelphia+PA+19120" "Longtime Olney Korean barbecue institution cooking marinated galbi and short ribs over real glowing charcoal alongside generous house-made banchan."),
    (New-Rest "Middle Child Clubhouse" "American / Sandwiches" '$$' "Fishtown" "Yes" "-" "-" "-" "-" "1232 N Front St, Philadelphia, PA 19122" "https://middlechildclubhouse.com/" "Playful Fishtown all-day diner, sandwich shop, and cocktail bar from Matt Cahn serving inventive daytime sandwiches and whimsical American dinners."),
    (New-Rest "Sao" "Lao / Southeast Asian Seafood" '$$$' "East Passyunk" "Yes" "-" "-" "-" "Yes" "1710 E Passyunk Ave, Philadelphia, PA 19148" "https://www.saophilly.com/" "Chef Phila Lorn's vibrant East Passyunk seafood restaurant and bar spotlighting oysters, crudos, whole fish, and wok-seared noodles with Lao and Southeast Asian flavors."),
    (New-Rest "South" "Southern" '$$' "Spring Garden" "Yes" "-" "-" "-" "-" "600 N Broad St, Philadelphia, PA 19130" "https://www.southjazzkitchen.com/" "Spring Garden live jazz parlor and polished Southern kitchen pairing nightly jazz performances with skillet cornbread, gumbo, and elevated comfort fare."),
    (New-Rest "South Philly Barbacoa" "Mexican" '$' "Bella Vista" "Yes" "-" "-" "-" "-" "1134 S 9th St, Philadelphia, PA 19147" "https://www.instagram.com/southphillybarbacoa/" "Chef Cristina Martinez's James Beard Award-winning weekend Mexican counter serving slow-cooked lamb barbacoa tacos and rich consomme on heirloom corn tortillas."),
    (New-Rest "Sulimay's" "American Diner" '$$' "Fishtown" "Yes" "-" "-" "-" "-" "632 E Girard Ave, Philadelphia, PA 19125" "https://www.breakfastatsulimays.com/" "Beloved Fishtown daytime diner flipping hearty omelets with local kielbasa, crisp hash browns, and cult-favorite whitefish scrapple."),
    (New-Rest "Emmett" "Mediterranean" '$$$' "Kensington" "-" "-" 6 "Finalist" "Yes" "161 W Girard Ave, Philadelphia, PA 19123" "https://www.emmettphilly.com/" "Warm Kensington Mediterranean restaurant centered around wood-fired cooking, vibrant Levantine-inspired small plates, and seasonal entrees."),
    (New-Rest "Bastia" "Corsican / Mediterranean" '$$$' "Fishtown" "-" "-" 14 "-" "-" "1401 E Susquehanna Ave, Philadelphia, PA 19125" "https://www.bastiafishtown.com/" "Chef Tyler Akin's sunlit Corsican and Sardinian restaurant inside Fishtown's Hotel Anna & Bel serving island-inspired pastas, grilled seafood, and Mediterranean wines."),
    (New-Rest "Ogawa" "Japanese / Sushi" '$$$$' "Old City" "-" "-" 20 "-" "-" "310 Market St, Philadelphia, PA 19106" "https://www.ogawaphilly.com/" "Serene Old City sushi and kappo destination offering an intimate chef-driven omakase counter alongside refined Japanese small plates."),
    (New-Rest "High Street" "American" '$$' "Center City" "-" "Selected" "-" "-" "-" "101 S 9th St, Door 1, Philadelphia, PA 19107" "https://highstreetonmarket.com/" "Center City bakery and seasonal American restaurant from Ellen Yin's hospitality group famed for naturally leavened breads, pastries, and farm-driven dinners."),
    (New-Rest "Suraya" "Lebanese" '$$$' "Fishtown" "-" "Selected" "-" "-" "-" "1528 Frankford Ave, Philadelphia, PA 19125" "https://www.surayaphilly.com/" "Sprawling Fishtown Lebanese cafe, market, and lush garden dining room serving wood-fired man'oushe, vibrant mezze, and Levantine grilled specialties."),
    (New-Rest "Vedge" "Vegan / Vegetarian" '$$$' "Midtown Village" "-" "Selected" "-" "-" "-" "1221 Locust St, Philadelphia, PA 19107" "https://www.vedgerestaurant.com/" "Rich Landau and Kate Jacoby's landmark Midtown Village vegetable-focused fine dining restaurant transforming seasonal produce into bold, smoky plates."),
    (New-Rest "Vernick Food & Drink" "Contemporary American" '$$$$' "Rittenhouse" "-" "Selected" "-" "Semifinalist" "-" "2031 Walnut St, Philadelphia, PA 19103" "https://www.vernickphilly.com/" "Greg Vernick's enduring Rittenhouse townhouse restaurant beloved for impeccable wood-fired New American dishes, famous toasts, and warm hospitality."),
    (New-Rest "Zeppoli" "Italian" '$$$' "Collingswood, NJ" "-" "-" 23 "-" "-" "618 W Collings Ave, Collingswood, NJ 08108" "https://zeppolirestaurant.com/" "Intimate Collingswood Sicilian BYOB by Chef Joey Baldino celebrated for handmade pastas, fresh seafood, and heartfelt southern Italian cooking."),
    (New-Rest "La Baja" "Mexican" '$$$' "Ambler, PA" "-" "-" 24 "-" "-" "9 N Main St, Ambler, PA 19002" "https://labajaambler.com/" "Chef Dionicio Jimenez's vibrant Ambler BYOB showcasing Baja California coastal Mexican cuisine with bold seafood aguachiles, tacos, and moles."),
    (New-Rest "Little Walter's" "Polish" '$$$' "Kensington" "-" "-" 25 "-" "-" "2049 E Hagert St, Philadelphia, PA 19125" "https://littlewaltersphilly.com/" "Chef Michael Brenfleck's modern Kensington Polish restaurant serving house-smoked kielbasa, pierogi, rye breads, and lively Eastern European fare."),
    (New-Rest "Gass & Main" "New American" '$$' "Haddonfield, NJ" "-" "-" 26 "-" "-" "7 Kings Ct, Haddonfield, NJ 08033" "https://gassandmain.com/" "Chef Dane DeMarco's welcoming Haddonfield New American bistro known for creative comfort dishes, standout sandwiches, and seasonal dinner plates."),
    (New-Rest "Fork" "New American" '$$$' "Old City" "-" "-" 27 "-" "-" "306 Market St, Philadelphia, PA 19106" "https://forkrestaurant.com/" "Ellen Yin's trailblazing Old City contemporary American institution offering refined Mid-Atlantic seasonal cuisine, craft cocktails, and stellar wine service."),
    (New-Rest "Vernick Fish" "Seafood" '$$$$' "Center City" "-" "-" 28 "Semifinalist" "-" "1 N 19th St, Philadelphia, PA 19103" "https://www.vernickfish.com/" "Greg Vernick's sleek oyster bar and modern American seafood restaurant at the Four Seasons Hotel showcasing pristine raw bar and hearth-roasted fish."),
    (New-Rest "Bolo" "Latin American" '$$$' "Rittenhouse" "-" "-" 31 "-" "-" "2025 Sansom St, Philadelphia, PA 19103" "https://bolophl.com/" "Chef Yun Fuentes's energetic Rittenhouse Latin American dining room and rum bar celebrating Puerto Rican and Caribbean flavors with bright cocktails."),
    (New-Rest "Char" "Pizza" '$$' "Kensington" "-" "-" 34 "-" "-" "310 Master St, Philadelphia, PA 19122" "https://www.char.pizza/" "Kensington artisan pizzeria turning out crisp, naturally leavened sourdough pies with seasonal toppings and neighborhood charm."),
    (New-Rest "Royal Tavern" "New American / Tavern" '$$' "Bella Vista" "-" "-" 35 "-" "-" "937 E Passyunk Ave, Philadelphia, PA 19147" "https://www.royaltavern.com/" "Classic Bella Vista neighborhood tavern and craft beer bar beloved for its legendary Angus burger, elevated pub fare, and lively late-night vibe."),
    (New-Rest "Dalessandro's" "American / Cheesesteaks" '$' "Roxborough" "-" "Bib Gourmand" "-" "-" "-" "600 Wendover St, Philadelphia, PA 19128" "https://dalessandros.com/" "Historic Roxborough corner institution earning a Michelin Bib Gourmand for finely chopped ribeye cheesesteaks piled high on soft rolls."),
    (New-Rest "Del Rossi's" "American / Pizza" '$' "Northern Liberties" "-" "Bib Gourmand" "-" "-" "-" "538 N 4th St, Philadelphia, PA 19123" "https://www.delrossis.com/" "Northern Liberties family-run cheesesteak and pizza shop recognized with a Michelin Bib Gourmand for Cooper Sharp steaks on house-baked seeded rolls."),
    (New-Rest "Dizengoff" "Israeli" '$$' "Rittenhouse" "-" "Bib Gourmand" "-" "-" "-" "1625 Sansom St, Philadelphia, PA 19103" "https://www.dizengoffphilly.com/" "Center City Michelin Bib Gourmand hummus bar by CookNSolo serving ultra-creamy Israeli hummus topped with rotating seasonal garnishes and warm pita."),
    (New-Rest "Famous 4th Street Delicatessen" "Deli" '$' "Queen Village" "-" "Bib Gourmand" "-" "-" "-" "700 S 4th St, Philadelphia, PA 19147" "https://www.famous4thstreetdelicatessen.com/" "Queen Village landmark Jewish delicatessen (since 1923) awarded a Michelin Bib Gourmand for towering pastrami sandwiches, matzo ball soup, and giant cookies."),
    (New-Rest "Fiorella" "Italian" '$$' "Bella Vista" "-" "Bib Gourmand" "-" "-" "-" "817 Christian St, Philadelphia, PA 19147" "https://fiorellaphilly.com/" "Marc Vetri's cozy 24-seat Italian Market pasta bar earning a Michelin Bib Gourmand for silky cacio e pepe, rigatoni with sausage ragu, and antipasti."),
    (New-Rest "Pizzeria Beddia" "Pizza" '$$' "Fishtown" "-" "Bib Gourmand" "-" "-" "-" "1313 N Lee St, Philadelphia, PA 19122" "https://www.pizzeriabeddia.com/" "Joe Beddia's acclaimed Fishtown Michelin Bib Gourmand pizzeria serving crisp, chewy naturally fermented pies, hoagie omakase, and natural wines."),
    (New-Rest "Sally" "Pizza" '$$' "Fitler Square" "-" "Bib Gourmand" "-" "-" "-" "2229 Spruce St, Philadelphia, PA 19103" "https://www.sallyphl.com/" "Fitler Square neighborhood gem earning a Michelin Bib Gourmand for wood-fired sourdough pizzas, seasonal small plates, and natural wines."),
    (New-Rest "Le Virt$uGrave" "Italian" '$$$' "East Passyunk" "-" "-" 37 "-" "-" "1927 E Passyunk Ave, Philadelphia, PA 19148" "https://www.levirtu.com/" "East Passyunk champion of Abruzzese Italian cuisine serving rustic handmade pastas, house-cured salumi, and rare central Italian wines."),
    (New-Rest "Rice & Sambal" "Indonesian" '$$$' "East Passyunk" "-" "-" 39 "-" "-" "1911 E Passyunk Ave, Philadelphia, PA 19148" "https://www.ricensambal.com/" "East Passyunk Indonesian BYOB offering deeply spiced regional plates and an intimate five-course weekend tasting menu."),
    (New-Rest "Lark" "New American" '$$$' "Bala Cynwyd, PA" "-" "-" 41 "-" "-" "611 Righters Ferry Rd, Bala Cynwyd, PA 19004" "https://www.larkpa.com/" "Chef Nicholas Elmi's stylish Bala Cynwyd rooftop restaurant and patio serving coastal Mediterranean and New American plates with river views."),
    (New-Rest "White Yak" "Tibetan" '$$' "Roxborough" "-" "-" 43 "-" "-" "6118 Ridge Ave, Philadelphia, PA 19128" "https://whiteyakrestaurant.com/" "Roxborough's warm Tibetan restaurant prized for handmade steamed and pan-fried momos, hearty thukpa noodle soups, and comforting Himalayan stews."),
    (New-Rest "June BYOB" "French" '$$$' "Collingswood, NJ" "-" "-" 44 "-" "-" "690 Haddon Ave, Collingswood, NJ 08108" "https://junebyob.com/" "Chef Richard Cusack's charming Collingswood French BYOB delivering classic Gallic bistro dishes like escargots, duck confit, and steak au poivre."),
    (New-Rest "Baby's Kusina + Market" "Filipino" '$$' "Brewerytown" "-" "-" 45 "-" "-" "2816 W Girard Ave, Philadelphia, PA 19130" "https://babysphl.com/" "Lively Brewerytown all-day Filipino cafe, market, and dinner spot serving ube pastries, silog brunch plates, and vibrant evening specials."),
    (New-Rest "Barclay Prime" "Steakhouse" '$$$$' "Rittenhouse" "-" "-" 46 "-" "-" "237 S 18th St, Philadelphia, PA 19103" "https://barclayprime.com/" "Stephen Starr's opulent Rittenhouse Square boutique steakhouse famous for Japanese Wagyu, bespoke steak knives, and lavish tableside service."),
    (New-Rest "Alif Brew" "Ethiopian" '$' "University City" "-" "-" 47 "-" "-" "4501 Baltimore Ave, Philadelphia, PA 19143" "https://www.alifamilyrestaurants.com/alif-brew" "West Philly all-day Ethiopian coffeehouse and cafe serving single-origin Ethiopian brews, spiced pastries, and savory platters."),
    (New-Rest "Dante & Luigi's" "Italian" '$$$' "Bella Vista" "-" "-" 49 "-" "-" "762 S 10th St, Philadelphia, PA 19147" "https://danteandluigis.com/" "America's oldest continuously operating Italian restaurant (since 1899) in Bella Vista serving white-tablecloth red-sauce classics and veal specialties."),
    (New-Rest "Megobari" "Georgian" '$$' "Northeast Philly" "-" "-" 50 "-" "-" "13328 Philmont Ave, Philadelphia, PA 19116" "https://www.megobari.us/" "Northeast Philly Georgian bakery and restaurant turning out bubbling cheese-filled khachapuri boats, juicy khinkali soup dumplings, and spiced stews."),
    (New-Rest "Alice" "New American" '$$$' "Bella Vista" "-" "-" "-" "-" "Yes" "901 Christian St, Philadelphia, PA 19147" "https://alicephiladelphia.com/" "Chef Dave Conn's intimate Bella Vista modern bistro built around a charcoal-fired oven turning out smoky shareable plates, crudo, handmade pastas, and a famed dry-aged burger."),
    (New-Rest "Fiore" "Italian / Bakery & Cafe" '$$' "East Kensington" "-" "-" "-" "Finalist" "-" "2413 Frankford Ave, Philadelphia, PA 19125" "https://www.fiore-finefoods.com/" "East Kensington Italian bakery and all-day cafe by 2026 James Beard Outstanding Pastry Chef finalist Justine MacNeil and Ed Crochet, prized for pastries, gelato, and pastas."),
    (New-Rest "Almanac" "Japanese / Cocktail Bar" '$$$' "Old City" "-" "-" "-" "Semifinalist" "-" "310 Market St, 2nd Fl, Philadelphia, PA 19106" "https://www.almanacphilly.com/" "Sleek Old City cocktail bar perched above Ogawa Sushi & Kappo, named a 2026 James Beard Best New Bar semifinalist for seasonal Japanese-American craft cocktails and bar bites."),
    (New-Rest "Radin's Delicatessen" "Deli" '$$' "Cherry Hill, NJ" "-" "-" "-" "Semifinalist" "-" "486 E Evesham Rd, Cherry Hill, NJ 08003" "https://www.radinsdelicatessen.com/" "Beloved Cherry Hill Jewish delicatessen by 2026 James Beard Best Chef: Mid-Atlantic semifinalist Russ Cowan, celebrated for towering house-cured pastrami, matzo ball soup, and baked goods.")
)

# Compute default score and sort metadata for deterministic ordering
$scored = foreach ($r in $restaurants) {
    $eScore = if ($r.Eater38 -eq "Yes") { 5.0 } else { 0.0 }
    $mScore = switch ($r.Michelin) {
        "3 Stars"      { 9.0 }
        "2 Stars"      { 7.0 }
        "1 Star"       { 5.0 }
        "Selected"     { 3.0 }
        "Bib Gourmand" { 2.0 }
        default        { 0.0 }
    }
    $pmRank = if ($r.PhillyMag -is [int]) { [int]$r.PhillyMag } else { 999 }
    $pmScore = if ($pmRank -le 50) { [math]::Max(0.0, 5.0 * (1.0 - ([math]::Floor(($pmRank - 1) / 5.0) * (5.0 / 50.0)))) } else { 0.0 }
    $jbScore = switch ($r.JamesBeard) {
        "Winner"       { 5.0 }
        "Finalist"     { 3.0 }
        "Semifinalist" { 1.5 }
        default        { 0.0 }
    }
    $clScore = if ($r.CraigLaban -eq "Yes") { 4.0 } else { 0.0 }

    $listsCount = $(if ($r.Eater38 -eq "Yes") { 1 } else { 0 }) +
                  $(if ($r.Michelin -ne "-") { 1 } else { 0 }) +
                  $(if ($pmRank -le 50) { 1 } else { 0 }) +
                  $(if ($r.JamesBeard -ne "-") { 1 } else { 0 }) +
                  $(if ($r.CraigLaban -eq "Yes") { 1 } else { 0 })

    [PSCustomObject]@{
        Data         = $r
        DefaultScore = [math]::Round(($eScore + $mScore + $pmScore + $jbScore + $clScore), 1)
        ListsCount   = $listsCount
        PhillyRank   = $pmRank
        Name         = $r.Restaurant
    }
}

$sorted = $scored | Sort-Object `
    @{ Expression = { $_.DefaultScore }; Descending = $true }, `
    @{ Expression = { $_.ListsCount }; Descending = $true }, `
    @{ Expression = { $_.PhillyRank }; Ascending = $true }, `
    @{ Expression = { $_.Name }; Ascending = $true }

if ($sorted.Count -ne 83) {
    throw "Expected 83 restaurants, got $($sorted.Count)"
}

$excel = $null
$wb = $null
$ws1 = $null
$ws2 = $null

try {
    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.ScreenUpdating = $false

    $wb = $excel.Workbooks.Add()
    while ($wb.Worksheets.Count -lt 2) {
        $wb.Worksheets.Add() | Out-Null
    }
    while ($wb.Worksheets.Count -gt 2) {
        $wb.Worksheets.Item($wb.Worksheets.Count).Delete()
    }

    $ws1 = $wb.Worksheets.Item(1)
    $ws2 = $wb.Worksheets.Item(2)
    $ws1.Name = "Master Restaurants Philly 2026"
    $ws2.Name = "Weighting"

    # Colors
    $forestGreen = To-ExcelColor 31 78 61      # #1F4E3D
    $tealBlue    = To-ExcelColor 27 79 114     # #1B4F72
    $zebraBlue   = To-ExcelColor 234 242 248   # #EAF2F8
    $white       = To-ExcelColor 255 255 255   # #FFFFFF
    $gridGray    = To-ExcelColor 217 217 217   # #D9D9D9
    $inputBlue   = To-ExcelColor 0 0 255       # #0000FF
    $darkText    = To-ExcelColor 33 37 41      # #212529
    $metaHeader  = To-ExcelColor 214 234 248   # #D6EAF8

    # ==========================================================
    # SHEET 2: Weighting
    # ==========================================================
    $ws2.Cells.Font.Name = "Calibri"
    $ws2.Cells.Font.Size = 11

    $wHeaders = @("Publication", "Weight", "Description")
    for ($c = 0; $c -lt $wHeaders.Count; $c++) {
        $ws2.Cells.Item(1, $c + 1).Value2 = $wHeaders[$c]
    }
    $weightRows = @(
        @("Eater 38", 5, "Points for inclusion on Eater 38 (Oct 2026)"),
        @("Philly Mag 50 Best Max Score", 5, "Points earned by top tier (#1 to #Step)"),
        @("Philly Mag 50 Best Step*", 5, "Every X ranks earn the same score (1-50); 5 = 10 tiers of 0.5 pts"),
        @("Michelin 3 Stars", 9, "Future-proofing (0 currently in Philadelphia)"),
        @("Michelin 2 Stars", 7, "Future-proofing (0 currently in Philadelphia)"),
        @("Michelin 1 Star", 5, "3 restaurants in Philadelphia"),
        @("Michelin Selected", 3, "19 restaurants in Philadelphia"),
        @("Michelin Bib Gourmand", 2, "10 restaurants in Philadelphia"),
        @("James Beard Winner (2026)", 5, "2 winners in Philadelphia (Kalaya, Royal Sushi & Izakaya)"),
        @("James Beard Finalist (2026)", 3, "5 non-winning finalists in Philadelphia area"),
        @("James Beard Semifinalist (2026)", 1.5, "8 non-finalist semifinalists in Philadelphia area"),
        @("Craig LaBan Top 10 (2026)", 4, "10 restaurants on The Philadelphia Inquirer Top 10 (Dec 2026)")
    )
    for ($i = 0; $i -lt $weightRows.Count; $i++) {
        $rowNum = $i + 2
        $ws2.Cells.Item($rowNum, 1).Value2 = $weightRows[$i][0]
        $ws2.Cells.Item($rowNum, 2).Value2 = [double]$weightRows[$i][1]
        $ws2.Cells.Item($rowNum, 3).Value2 = $weightRows[$i][2]
    }

    $wHeader = $ws2.Range("A1:C1")
    $wHeader.Interior.Color = $tealBlue
    $wHeader.Font.Color = $white
    $wHeader.Font.Bold = $true
    $wHeader.HorizontalAlignment = -4108 # xlCenter
    $wHeader.VerticalAlignment = -4108
    $wHeader.RowHeight = 24

    $wBody = $ws2.Range("A2:C13")
    $wBody.Interior.Color = $zebraBlue
    $wBody.Font.Color = $darkText
    $wBody.VerticalAlignment = -4108

    $wInputs = $ws2.Range("B2:B13")
    $wInputs.Font.Color = $inputBlue
    $wInputs.Font.Bold = $true
    $wInputs.HorizontalAlignment = -4108
    $wInputs.NumberFormat = "0.#"
    $ws2.Range("B12").NumberFormat = "0.0"

    $wTableAll = $ws2.Range("A1:C13")
    $wTableAll.Borders.LineStyle = 1
    $wTableAll.Borders.Weight = 2
    $wTableAll.Borders.Color = $gridGray

    # Footnote A15
    $ws2.Range("A15").Value2 = "* Every X restaurants earn the same score (1-50). Max value of 50 gives all 50 ranked restaurants the max score. Min value of 1 gives each restaurant a unique score (5.0 down to 0.1). Edit any number in B2:B13 to customize rankings -- Master tab formulas recalculate automatically."
    $ws2.Range("A15:C15").Merge()
    $ws2.Range("A15:C15").WrapText = $true
    $ws2.Range("A15").Font.Italic = $true
    $ws2.Range("A15").Font.Size = 10
    $ws2.Rows.Item(15).RowHeight = 32

    # Dynamic Philly Mag Score Tier Preview A17:C27
    $pHeaders = @("Philly Mag Rank Tier", "Sample Rank", "Points Earned")
    for ($c = 0; $c -lt $pHeaders.Count; $c++) {
        $ws2.Cells.Item(17, $c + 1).Value2 = $pHeaders[$c]
    }
    $pHeader = $ws2.Range("A17:C17")
    $pHeader.Interior.Color = $tealBlue
    $pHeader.Font.Color = $white
    $pHeader.Font.Bold = $true
    $pHeader.HorizontalAlignment = -4108
    $pHeader.RowHeight = 22

    $ws2.Range("A18:A27").NumberFormat = "@"
    $sampleRanks = @(1, 6, 11, 16, 21, 26, 31, 36, 41, 46)
    for ($i = 0; $i -lt $sampleRanks.Count; $i++) {
        $rNum = 18 + $i
        $sr = $sampleRanks[$i]
        $endSr = $sr + 4
        $ws2.Cells.Item($rNum, 1).Value2 = "#$sr-$endSr"
        $ws2.Cells.Item($rNum, 2).Value2 = [int]$sr
        $ws2.Cells.Item($rNum, 3).Formula = "=MAX(0,`$B`$3*(1-INT((B$rNum-1)/`$B`$4)*(`$B`$4/50)))"
    }
    $ws2.Range("A18:B27").HorizontalAlignment = -4108
    $ws2.Range("C18:C27").NumberFormat = "0.0"
    $ws2.Range("C18:C27").HorizontalAlignment = -4108
    $ws2.Range("A18:C27").Interior.Color = $zebraBlue
    $ws2.Range("A17:C27").Borders.LineStyle = 1
    $ws2.Range("A17:C27").Borders.Weight = 2
    $ws2.Range("A17:C27").Borders.Color = $gridGray

    # Sources & Notes A29:C35
    $sHeaders = @("Source", "Edition / Updated", "URL")
    for ($c = 0; $c -lt $sHeaders.Count; $c++) {
        $ws2.Cells.Item(29, $c + 1).Value2 = $sHeaders[$c]
    }
    $sHeader = $ws2.Range("A29:C29")
    $sHeader.Interior.Color = $tealBlue
    $sHeader.Font.Color = $white
    $sHeader.Font.Bold = $true
    $sHeader.HorizontalAlignment = -4108
    $sHeader.RowHeight = 22

    $sources = @(
        @("Philadelphia Magazine 50 Best", "2026 Edition (Jan 19, 2026; mod. May 29, 2026)", "https://www.phillymag.com/restaurants/50-best-restaurants/"),
        @("MICHELIN Guide Philadelphia", "Inaugural 2025 (Nov 18, 2025; live Dec 2026)", "https://guide.michelin.com/us/en/pennsylvania/philadelphia_2942787/restaurants"),
        @("Eater 38 Philadelphia", "Updated Oct 6, 2026", "https://philly.eater.com/maps/best-philadelphia-restaurants-38-map-philly"),
        @("2026 James Beard Awards", "Winners, Finalists & Semifinalists (2026)", "https://www.jamesbeard.org/awards"),
        @("Craig LaBan Top 10 (2026)", "Philadelphia Inquirer (Dec 2026)", "https://www.inquirer.com/food/craig-laban/"),
        @("Template Inspiration", "r/washingtondc Meta-Ranking (u/crimsonavy)", "https://www.reddit.com/r/washingtondc/comments/1qyvu7t/a_weighted_metaranking_of_175_dc_restaurants/")
    )
    for ($i = 0; $i -lt $sources.Count; $i++) {
        $rNum = 30 + $i
        $ws2.Cells.Item($rNum, 1).Value2 = $sources[$i][0]
        $ws2.Cells.Item($rNum, 2).Value2 = $sources[$i][1]
        $ws2.Cells.Item($rNum, 3).Value2 = $sources[$i][2]
        $ws2.Hyperlinks.Add($ws2.Cells.Item($rNum, 3), $sources[$i][2]) | Out-Null
    }
    $ws2.Range("A30:C35").Interior.Color = $white
    $ws2.Range("A29:C35").Borders.LineStyle = 1
    $ws2.Range("A29:C35").Borders.Weight = 2
    $ws2.Range("A29:C35").Borders.Color = $gridGray

    $ws2.Columns.Item("A").ColumnWidth = 34
    $ws2.Columns.Item("B").ColumnWidth = 44
    $ws2.Columns.Item("C").ColumnWidth = 72

    # ==========================================================
    # SHEET 1: Master Restaurants Philly 2026
    # ==========================================================
    $ws1.Cells.Font.Name = "Calibri"
    $ws1.Cells.Font.Size = 11

    $headers = @(
        "Weighted Rank",
        "Restaurant",
        "Cuisine",
        "Price",
        "Neighborhood",
        "Eater 38 (Oct 2026)",
        "Michelin Guide",
        "Philly Mag 50 Best (2026)",
        "James Beard (2026)",
        "Craig LaBan Top 10 (2026)",
        "Lists Count",
        "Weighted Critic Score",
        "Personal Score",
        "Address",
        "Website",
        "Short Description"
    )
    for ($c = 0; $c -lt $headers.Count; $c++) {
        $ws1.Cells.Item(1, $c + 1).Value2 = $headers[$c]
    }

    $lastRow = 1 + $sorted.Count # 84
    for ($i = 0; $i -lt $sorted.Count; $i++) {
        $rowNum = $i + 2
        $item = $sorted[$i].Data

        $ws1.Cells.Item($rowNum, 1).Formula = "=RANK(L$rowNum,`$L`$2:`$L`$$lastRow)"
        $ws1.Cells.Item($rowNum, 2).Value2 = $item.Restaurant
        $ws1.Cells.Item($rowNum, 3).Value2 = $item.Cuisine
        $ws1.Cells.Item($rowNum, 4).Value2 = $item.Price
        $ws1.Cells.Item($rowNum, 5).Value2 = $item.Neighborhood
        $ws1.Cells.Item($rowNum, 6).Value2 = $item.Eater38
        $ws1.Cells.Item($rowNum, 7).Value2 = $item.Michelin
        if ($item.PhillyMag -is [int]) {
            $ws1.Cells.Item($rowNum, 8).Value2 = [int]$item.PhillyMag
        } else {
            $ws1.Cells.Item($rowNum, 8).Value2 = "-"
        }
        $ws1.Cells.Item($rowNum, 9).Value2 = $item.JamesBeard
        $ws1.Cells.Item($rowNum, 10).Value2 = $item.CraigLaban
        $ws1.Cells.Item($rowNum, 11).Formula = "=(F$rowNum=`"Yes`")+(G$rowNum<>`"-`")+(ISNUMBER(H$rowNum))+(I$rowNum<>`"-`")+(J$rowNum=`"Yes`")"
        $ws1.Cells.Item($rowNum, 12).Formula = "=IF(F$rowNum=`"Yes`",Weighting!`$B`$2,0)+IF(G$rowNum=`"3 Stars`",Weighting!`$B`$5,IF(G$rowNum=`"2 Stars`",Weighting!`$B`$6,IF(G$rowNum=`"1 Star`",Weighting!`$B`$7,IF(G$rowNum=`"Selected`",Weighting!`$B`$8,IF(G$rowNum=`"Bib Gourmand`",Weighting!`$B`$9,0)))))+IF(ISNUMBER(H$rowNum),MAX(0,Weighting!`$B`$3*(1-INT((H$rowNum-1)/Weighting!`$B`$4)*(Weighting!`$B`$4/50))),0)+IF(I$rowNum=`"Winner`",Weighting!`$B`$10,IF(I$rowNum=`"Finalist`",Weighting!`$B`$11,IF(I$rowNum=`"Semifinalist`",Weighting!`$B`$12,0)))+IF(J$rowNum=`"Yes`",Weighting!`$B`$13,0)"
        # M (13): Personal Score intentionally left blank
        $ws1.Cells.Item($rowNum, 14).Value2 = $item.Address
        $ws1.Hyperlinks.Add($ws1.Cells.Item($rowNum, 15), $item.Website, "", "", $item.Website) | Out-Null
        $ws1.Cells.Item($rowNum, 16).Value2 = $item.Description
    }

    # Add Excel Table (Table1) on A1:P84
    $tableRange = $ws1.Range("A1:P$lastRow")
    $listObj = $ws1.ListObjects.Add(1, $tableRange, $null, 1)
    $listObj.Name = "Table1"
    $listObj.TableStyle = ""

    # Header styling
    $hRange = $ws1.Range("A1:P1")
    $hRange.Interior.Color = $forestGreen
    $hRange.Font.Color = $white
    $hRange.Font.Bold = $true
    $hRange.HorizontalAlignment = -4108 # xlCenter
    $hRange.VerticalAlignment = -4108
    $hRange.WrapText = $true
    $hRange.RowHeight = 30

    # Comment on M1
    $ws1.Range("M1").AddComment("Optional personal rating (1-5): 5 = Highly recommended, 3 = Quite fine, 1 = Suggest another option") | Out-Null

    # Zebra striping & borders
    for ($r = 2; $r -le $lastRow; $r++) {
        $rowRange = $ws1.Range("A${r}:P${r}")
        if ($r % 2 -eq 0) {
            $rowRange.Interior.Color = $zebraBlue
        } else {
            $rowRange.Interior.Color = $white
        }
        $rowRange.VerticalAlignment = -4108
    }

    $dataRange = $ws1.Range("A2:P$lastRow")
    $dataRange.Font.Color = $darkText
    $dataRange.Borders.LineStyle = 1
    $dataRange.Borders.Weight = 2
    $dataRange.Borders.Color = $gridGray

    $hRange.Borders.LineStyle = 1
    $hRange.Borders.Weight = 2
    $hRange.Borders.Color = $forestGreen

    # Thick dark-green right border on Table1 (Column P)
    $rightCol = $ws1.Range("P1:P$lastRow")
    $rightCol.Borders.Item(10).LineStyle = 1 # xlEdgeRight = 10
    $rightCol.Borders.Item(10).Weight = -4138 # xlMedium
    $rightCol.Borders.Item(10).Color = $forestGreen

    # Alignments & Number Formats
    $ws1.Range("A2:A$lastRow").HorizontalAlignment = -4108
    $ws1.Range("A2:A$lastRow").NumberFormat = "0"
    $ws1.Range("B2:C$lastRow").HorizontalAlignment = -4131 # xlLeft
    $ws1.Range("D2:D$lastRow").HorizontalAlignment = -4108
    $ws1.Range("E2:E$lastRow").HorizontalAlignment = -4131
    $ws1.Range("F2:K$lastRow").HorizontalAlignment = -4108
    $ws1.Range("H2:H$lastRow").NumberFormat = "0"
    $ws1.Range("K2:K$lastRow").NumberFormat = "0"
    $ws1.Range("L2:L$lastRow").HorizontalAlignment = -4152 # xlRight
    $ws1.Range("L2:L$lastRow").NumberFormat = "0.0"
    $ws1.Range("L2:L$lastRow").Font.Bold = $true
    $ws1.Range("M2:M$lastRow").HorizontalAlignment = -4108
    $ws1.Range("N2:P$lastRow").HorizontalAlignment = -4131
    $ws1.Range("P2:P$lastRow").WrapText = $true

    # Summary Metadata Block (R1:S10)
    $ws1.Range("R1").Value2 = "Date Updated:"
    $ws1.Range("S1").Value2 = [datetime]"2026-12-13"
    $ws1.Range("S1").NumberFormat = "mmm yyyy"

    $ws1.Range("R2").Value2 = "Total Restaurants:"
    $ws1.Range("S2").Formula = "=COUNTA(B2:B$lastRow)"

    $ws1.Range("R3").Value2 = "All 5 Lists:"
    $ws1.Range("S3").Formula = "=COUNTIF(K2:K$lastRow,5)"

    $ws1.Range("R4").Value2 = "3+ Lists:"
    $ws1.Range("S4").Formula = '=COUNTIF(K2:K' + $lastRow + ',">=3")'

    $ws1.Range("R5").Value2 = "2 Lists:"
    $ws1.Range("S5").Formula = "=COUNTIF(K2:K$lastRow,2)"

    $ws1.Range("R6").Value2 = "Eater 38 Count:"
    $ws1.Range("S6").Formula = "=COUNTIF(F2:F$lastRow,`"Yes`")"

    $ws1.Range("R7").Value2 = "Michelin Count:"
    $ws1.Range("S7").Formula = '=COUNTIF(G2:G' + $lastRow + ',"<>-")'

    $ws1.Range("R8").Value2 = "Philly Mag 50 Count:"
    $ws1.Range("S8").Formula = "=COUNT(H2:H$lastRow)"

    $ws1.Range("R9").Value2 = "James Beard 2026:"
    $ws1.Range("S9").Formula = '=COUNTIF(I2:I' + $lastRow + ',"<>-")'

    $ws1.Range("R10").Value2 = "Craig LaBan Top 10:"
    $ws1.Range("S10").Formula = "=COUNTIF(J2:J$lastRow,`"Yes`")"

    $metaRange = $ws1.Range("R1:S10")
    $metaRange.Interior.Color = $zebraBlue
    $metaRange.Borders.LineStyle = 1
    $metaRange.Borders.Weight = 2
    $metaRange.Borders.Color = $gridGray
    $ws1.Range("R1:R10").Font.Bold = $true
    $ws1.Range("R1:S1").Interior.Color = $metaHeader
    $ws1.Range("S2:S10").NumberFormat = "0"
    $ws1.Range("S1:S10").HorizontalAlignment = -4152

    # Column Widths
    $ws1.Columns.Item("A").ColumnWidth = 11
    $ws1.Columns.Item("B").ColumnWidth = 30
    $ws1.Columns.Item("C").ColumnWidth = 28
    $ws1.Columns.Item("D").ColumnWidth = 8
    $ws1.Columns.Item("E").ColumnWidth = 19
    $ws1.Columns.Item("F").ColumnWidth = 14
    $ws1.Columns.Item("G").ColumnWidth = 15
    $ws1.Columns.Item("H").ColumnWidth = 15
    $ws1.Columns.Item("I").ColumnWidth = 16
    $ws1.Columns.Item("J").ColumnWidth = 16
    $ws1.Columns.Item("K").ColumnWidth = 10
    $ws1.Columns.Item("L").ColumnWidth = 14
    $ws1.Columns.Item("M").ColumnWidth = 12
    $ws1.Columns.Item("N").ColumnWidth = 43
    $ws1.Columns.Item("O").ColumnWidth = 38
    $ws1.Columns.Item("P").ColumnWidth = 56
    $ws1.Columns.Item("Q").ColumnWidth = 3
    $ws1.Columns.Item("R").ColumnWidth = 22
    $ws1.Columns.Item("S").ColumnWidth = 12

    # Freeze top row on Sheet 1
    $ws1.Activate()
    $excel.ActiveWindow.SplitColumn = 0
    $excel.ActiveWindow.SplitRow = 1
    $excel.ActiveWindow.FreezePanes = $true
    $ws1.Range("A1").Select() | Out-Null

    $excel.CalculateFull()

    if (Test-Path $outPath) {
        Remove-Item $outPath -Force
    }
    $wb.SaveAs($outPath, 51)
    Write-Output "SAVED: $outPath"
}
finally {
    if ($wb) {
        try { $wb.Close($false) } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($wb) | Out-Null
    }
    if ($ws1) { [System.Runtime.Interopservices.Marshal]::ReleaseComObject($ws1) | Out-Null }
    if ($ws2) { [System.Runtime.Interopservices.Marshal]::ReleaseComObject($ws2) | Out-Null }
    if ($excel) {
        try { $excel.Quit() } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($excel) | Out-Null
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}

(function (root) {
  "use strict";
  // Recognition estimates, not measured population statistics. Names stay factual;
  // rarity measures how uncommon an answer is to its prompt, never its importance.
  const sets = [
    [
      "games",
      "VIDEO GAMES",
      "Name a video game.",
      "Minecraft|10;Fortnite|13;Roblox|16;Grand Theft Auto V=GTA V=GTA 5|19;Super Mario Bros=Super Mario Brothers|22;Tetris|24;Counter-Strike 2=CS2=Counterstrike|28;Call of Duty|29;The Legend of Zelda|31;Pokemon=Pokémon|20;Elden Ring|38;Halo|35;Portal|43;Half-Life=Half Life|44;Terraria|39;Hollow Knight|49;Undertale|46;Outer Wilds|64;Disco Elysium|67;Inscryption|68;Rain World|74;Return of the Obra Dinn=Obra Dinn|78;Baba Is You|76;Noita|75;Cruelty Squad|84;Pathologic 2|87;Dwarf Fortress|77;Caves of Qud|86;Hylics|88;LSD Dream Emulator|91;Yume Nikki|85;Space Funeral|93;Dujanah|95;Off=OFF|83;Riven|80;Loom|86;Tunic|68;Celeste|54;ULTRAKILL=Ultra Kill|60;The Stanley Parable|63;Katamari Damacy|72;Superliminal|65",
    ],
    [
      "disasters",
      "NATURAL DISASTERS",
      "Name a natural disaster or a named disaster event.",
      "Earthquake|10;Tsunami|18;Hurricane|20;Tornado|24;Flood|22;Volcanic eruption=Volcano eruption|27;Avalanche|37;Drought|35;Wildfire|31;Landslide|45;Blizzard|41;Cyclone|42;Dust storm|51;Ice storm|56;Limnic eruption|89;Pyroclastic flow|78;Lahar|88;Megatsunami|73;Glacial lake outburst flood=GLOF|90;Lake Nyos disaster=Lake Nyos|86;Great Lisbon earthquake=1755 Lisbon earthquake|79;Krakatoa eruption=Krakatoa|61;Mount Tambora eruption=Tambora|82;Tunguska event=Tunguska|69;Lituya Bay megatsunami=Lituya Bay|83;Carrington Event|76;Joplin tornado|71;Tohoku earthquake=2011 Tohoku earthquake|66;Hurricane Katrina=Katrina|33;Hurricane Mitch|75;Storegga Slide|94;Peshtigo fire|87;Huascaran avalanche|92;Bhola cyclone|84;Great Smog of London|72;Supercell|68",
    ],
    [
      "history",
      "WORLD HISTORY",
      "Name a significant historical event.",
      "World War II=WW2=Second World War|12;World War I=WW1=First World War|19;Moon landing=Apollo 11|23;Fall of the Berlin Wall|31;French Revolution|34;Industrial Revolution|39;American Revolution|36;Black Death|40;Chernobyl disaster=Chernobyl|35;Titanic sinking=Titanic|26;September 11 attacks=9/11 attacks=9/11|28;Hiroshima atomic bombing=Hiroshima|38;D-Day=Normandy landings|44;Cuban Missile Crisis|54;Great Depression|41;Rwandan genocide|61;Partition of India|65;Bhopal disaster=Bhopal|71;Tulip mania|76;Great Emu War=Emu War|69;Defenestration of Prague|82;Dancing plague of 1518=Dancing plague|85;Great Molasses Flood|81;Taiping Rebellion|83;Year Without a Summer|84;Battle of Karánsebes=Battle of Karansebes|92;Cadaver Synod|94;Nika riots|89;War of the Bucket|90;Erfurt latrine disaster|96;The Great Stink=Great Stink|87;Treaty of Tordesillas|85;Sinking of the Vasa=Vasa sinking|80;The Pig War=Pig War|86;Fall of Constantinople|58;Bronze Age collapse|73",
    ],
    [
      "animals",
      "ANIMALS",
      "Name an animal.",
      "Dog|5;Cat|7;Lion|14;Elephant|17;Tiger|19;Shark|22;Dolphin|26;Eagle|29;Wolf|25;Penguin|28;Octopus|38;Axolotl|52;Capybara|49;Platypus|57;Pangolin|67;Quokka|69;Okapi|73;Aye-aye=Aye aye|78;Saiga antelope=Saiga|79;Shoebill|74;Blobfish|65;Maned wolf|76;Tardigrade=Water bear|71;Sunda colugo|88;Lowland streaked tenrec|93;Pink fairy armadillo|90;Dumbo octopus|83;Vampire squid|81;Goblin shark|77;Solenodon|92;Olm|89;Binturong|85;Gerenuk|90;Fossa|87;Thorny devil|82;Kakapo|80;Potoo|86;Numbat|91",
    ],
    [
      "space",
      "SPACE",
      "Name a real object or phenomenon in space.",
      "Sun|6;Moon|8;Mars|15;Earth|10;Jupiter|23;Saturn|26;Black hole|25;Milky Way|30;Andromeda Galaxy=Andromeda|43;Neutron star|58;Pulsar|61;Quasar|62;Magnetar|73;Betelgeuse|60;Europa|53;Enceladus|71;Pillars of Creation|68;Sagittarius A*=Sagittarius A|74;TON 618|80;Stephenson 2-18|87;Tabby\u0027s Star=Tabbys Star=KIC 8462852|85;Hoag\u0027s Object=Hoags Object|92;The Great Attractor=Great Attractor|82;Bootes Void=Boötes Void|84;UY Scuti|78;Oumuamua=1I Oumuamua|76;PSR B1257+12|95;R136a1|93;WASP-12b|91;HD 189733 b|90;Einstein Cross|88;Cosmic microwave background=CMB|69;Rogue planet|72;Helix Nebula|74;Fermi bubbles|89;Lagrange point|77",
    ],
    [
      "places",
      "PLACES",
      "Name a real place on Earth.",
      "New York=New York City=NYC|10;Paris|12;London|14;Tokyo|17;China|13;Mount Everest=Everest|26;Sahara|31;Antarctica|37;Machu Picchu|42;Iceland|39;Easter Island=Rapa Nui|55;Socotra|78;Svalbard|68;Tristan da Cunha|88;Pitcairn Island=Pitcairn Islands|84;Point Nemo|80;Dallol|89;Darvaza gas crater=Door to Hell|82;Lake Baikal|69;Salar de Uyuni|76;Danakil Depression|85;Bouvet Island|92;Kerguelen Islands=Kerguelen|93;Coober Pedy|86;Aogashima|90;Lake Vostok|87;Sentinel Island=North Sentinel Island|73;Wadi Rum|74;Zhangjiajie|79;Derinkuyu|88;Richat Structure=Eye of the Sahara|83;Nauru|81;Tuvalu|77;Surtsey|91;Mariana Trench|47;Gangkhar Puensum|95",
    ],
    [
      "food",
      "FOOD",
      "Name a food or dish.",
      "Pizza|5;Burger=Hamburger|10;Sushi|18;Pasta|16;Tacos=Taco|21;Rice|23;Chocolate|17;Ice cream|19;Ramen|30;Dumplings|34;Curry|33;Kimchi|46;Poutine|55;Goulash|60;Ceviche|58;Shakshuka|66;Khachapuri|78;Injera|75;Natto|77;Surstromming=Surströmming|83;Hákarl=Hakarl|85;Fugu|70;Balut|79;Century egg|72;Casu marzu|88;Kiviak|94;Smalahove|91;Escamoles|89;Sannakji|86;Salmiakki|87;Muktuk|93;Lutefisk|82;Koshari|76;Mole poblano|84;Rendang|68;Knafeh=Kunafa|74",
    ],
    [
      "characters",
      "FICTIONAL CHARACTERS",
      "Name a fictional character.",
      "Mario|8;Spider-Man=Spiderman|13;Batman|15;Pikachu|19;Harry Potter|21;SpongeBob SquarePants=Spongebob|22;Sonic the Hedgehog=Sonic|24;Darth Vader|26;Goku|29;Shrek|28;Link|35;Master Chief|48;Kirby|45;Samus Aran=Samus|57;Gordon Freeman|60;GLaDOS=Glados|62;Dante|61;V1|77;The Knight=Knight from Hollow Knight|72;Sans|56;The Batter|87;Harry Du Bois|83;Kim Kitsuragi|84;Rincewind|80;Judge Holden|86;AM=Allied Mastercomputer|89;The Shrike|91;Guts|67;Solaire of Astora=Solaire|73;Moomintroll|79;Snufkin|81;The Qu=Qu|93;Zaphod Beeblebrox|85;Hobbes|69;Rocky and Bullwinkle|82;Fone Bone|92",
    ],
    [
      "inventions",
      "INVENTIONS",
      "Name a human invention.",
      "Wheel|8;Internet|12;Telephone|20;Light bulb|24;Computer|17;Airplane=Aeroplane|25;Printing press|35;Steam engine|39;Radio|33;Compass|42;Microscope|48;Telescope|46;Transistor|61;Velcro|64;Pacemaker|66;Jacquard loom|80;Antikythera mechanism|83;Aeolipile|91;Astrolabe|79;Stirling engine|84;Fresnel lens|86;Watt linkage|90;Nixie tube|85;Graphene|73;Ferrofluid|78;Klein bottle|82;Tensegrity|88;Orrery|89;Foucault pendulum|81;Difference engine|87;Bessemer process|92;Chladni plate|93;Tesla coil|68;Gyroscope|70;Segway|65;Draisienne|95",
    ],
    [
      "movies",
      "FILM",
      "Name a film.",
      "Titanic|10;Avatar|14;Star Wars|18;The Avengers=Avengers|22;Shrek|20;The Matrix=Matrix|30;Jurassic Park|29;The Lion King|27;Inception|36;Interstellar|38;The Godfather|41;Spirited Away|51;Parasite|54;Akira|65;Stalker|79;Come and See|82;Eraserhead|80;House=Hausu|86;The Holy Mountain|88;Fantastic Planet|87;Possession|85;Tetsuo The Iron Man=Tetsuo|90;La Jetee=La Jetée|91;The Color of Pomegranates|93;The Turin Horse|94;Daisies|92;On the Silver Globe|95;The Cabinet of Dr Caligari=The Cabinet of Dr. Caligari|84;Brazil|75;Paprika|73;Perfect Blue|74;Wings of Desire|89;The Lobster|76;Rubber|83;Primer|81;The Fall|86",
    ],
    [
      "science",
      "SCIENCE",
      "Name a scientific concept or phenomenon.",
      "Gravity|8;Evolution|22;Photosynthesis|28;Electricity|18;Magnetism|34;Relativity|39;Quantum mechanics|43;Entropy|52;Superposition|65;Dark matter|49;Antimatter|57;Time dilation|61;Quantum entanglement|64;Sonoluminescence|86;Cherenkov radiation|81;Casimir effect|87;Bose-Einstein condensate|82;Hawking radiation|74;Meissner effect|89;Quantum tunneling|76;St Elmo\u0027s fire=St Elmos fire|80;Fata Morgana|85;Kelvin-Helmholtz instability|94;Rayleigh scattering|83;Brinicle|90;Ball lightning|72;Leidenfrost effect|84;Fulgurite|91;Triboluminescence|93;Quasicrystal|88;Lichtenberg figure|87;Brownian motion|78;Bioluminescence|62;Murmuration|77;Ferrovolcanism|96;Quantum immortality|92",
    ],
    [
      "myth",
      "MYTH & FOLKLORE",
      "Name a creature or figure from mythology or folklore.",
      "Dragon|8;Zeus|22;Thor|26;Unicorn|20;Mermaid|30;Vampire|27;Werewolf|32;Medusa|41;Cerberus|52;Phoenix|43;Kraken|51;Basilisk|61;Hydra|57;Kitsune|65;Wendigo|67;Mothman|64;Baba Yaga|69;Jörmungandr=Jormungandr|76;Nuckelavee|91;Kelpie|83;Bunyip|85;Tatzelwurm|94;Afanc|93;Leshy|82;Ahuizotl|95;Baku|88;Dullahan|86;Pukwudgie|92;Huldra|89;Simurgh|87;Qilin|80;Yatagarasu|90;Arachne|73;Selkie|81;Tikbalang|94;Ammit|84",
    ],
    [
      "music",
      "MUSIC",
      "Name a musical instrument.",
      "Guitar|6;Piano|10;Drums|17;Violin|23;Trumpet|30;Flute|28;Saxophone|37;Harp|42;Accordion|48;Banjo|51;Ukulele|46;Sitar|61;Theremin|74;Didgeridoo|66;Hurdy-gurdy=Hurdy gurdy|80;Glass armonica=Glass harmonica|87;Nyckelharpa|92;Ondes Martenot|94;Hang drum=Handpan|77;Waterphone|89;Contrabass balalaika|93;Sheng|85;Duduk|86;Erhu|75;Kora|88;Mbira|84;Daxophone|96;Octobass|91;Stalacpipe organ|95;Ocarina|64;Kalimba|70;Bodhran=Bodhrán|90;Cajon=Cajón|81;Sarangi|93;Gamelan|83;Hydraulophone|95",
    ],
    [
      "objects",
      "ODD OBJECTS",
      "Name an object you could hold or use.",
      "Phone|5;Book|12;Pen|16;Key|20;Mug|25;Chair|22;Watch|28;Dice|31;Magnifying glass|45;Rubik\u0027s Cube=Rubiks Cube|40;Pocket sundial|75;Slide rule|72;Abacus|66;Sextant|78;Plumb bob|82;Spinning jenny|86;Dodecahedron|79;Gyrocompass|87;Kintsugi bowl|83;Puzzle jug|91;Crookes radiometer|90;Newton\u0027s cradle=Newtons cradle|63;Galton board|89;Netsuke|93;Quipu=Khipu|88;Roman dodecahedron|92;Nimcha|95;Pewter flagon|85;Pounamu hei-tiki|96;Kaleidoscope|67;Perpetual calendar|80;Cipher disk|84;Volvelle|94;Armillary sphere|91;Fidget spinner|36;Spork|49",
    ],
    [
      "plants",
      "PLANTS & FUNGI",
      "Name a plant or fungus.",
      "Rose|8;Oak|20;Sunflower|24;Cactus|27;Mushroom|18;Bamboo|35;Venus flytrap|49;Sequoia|57;Baobab|62;Rafflesia|76;Corpse flower=Titan arum|72;Welwitschia|89;Dragon blood tree|81;Ghost pipe|85;Doll\u0027s eyes=Dolls eyes|87;Bleeding tooth fungus|83;Lion\u0027s mane=Lions mane|71;Cordyceps|68;Hydnellum peckii|93;Devil\u0027s fingers=Devils fingers|90;Lithops|88;Rainbow eucalyptus|80;Wollemi pine|92;Sundew|74;Sensitive plant=Mimosa pudica|78;Resurrection plant|84;Jade vine|91;Black bat flower|86;Monkey puzzle tree|82;Bristlecone pine|79;Pando|87;Yareta|94;Puya raimondii|95;Stinking corpse lily|88;Dendrocnide moroides=Gympie gympie|93;Amanita muscaria|77",
    ],
    [
      "sports",
      "SPORTS & GAMES",
      "Name a sport or competitive game.",
      "Football=Soccer|8;Basketball|15;Tennis|23;Chess|25;Baseball|28;Cricket|31;Golf|34;Swimming|30;Boxing|41;Badminton|42;Fencing|55;Curling|61;Bobsleigh|67;Kabaddi|74;Sepak takraw|84;Buzkashi|89;Calcio storico|90;Underwater hockey|85;Chess boxing=Chessboxing|80;Bossaball|88;Extreme ironing|87;Wife carrying|82;Shin kicking|86;Ferret legging|94;Octopush|93;Hornussen|92;Pesapallo=Pesäpallo|91;Jai alai|83;Hurling|72;Lacrosse|63;Go|57;Shogi|76;Bandy|81;Korfball|86;Tchoukball|92;Yukigassen|95",
    ],
    [
      "technology",
      "TECHNOLOGY",
      "Name a programming language or computer technology.",
      "Python|10;JavaScript=Javascript=JS|18;Java|24;HTML|26;C++=CPP|30;CSS|34;Linux|35;Windows|16;Wi-Fi=Wifi|21;Bluetooth|29;Rust|51;TypeScript|48;Ruby|59;Haskell|71;Lisp|74;Prolog|77;Erlang|79;OCaml|81;Forth|86;APL|88;Befunge|93;Malbolge|95;INTERCAL|96;Brainfuck=Brainf*ck|85;COBOL|69;Fortran|68;Smalltalk|83;Ada|80;Elixir|76;Nix|84;WebAssembly=WASM|73;Zig|78;Piet|94;Whitespace|91;J|92;HolyC|90",
    ],
    [
      "books",
      "BOOKS",
      "Name a book or written work.",
      "Harry Potter|12;The Bible=Bible|8;The Hobbit|26;The Lord of the Rings|28;1984=Nineteen Eighty-Four|34;Dune|37;The Little Prince|42;Frankenstein|45;Dracula|48;The Odyssey|51;The Divine Comedy|57;The Hitchhiker\u0027s Guide to the Galaxy=Hitchhikers Guide to the Galaxy|54;House of Leaves|77;Blood Meridian|76;The Book of the New Sun|86;The Third Policeman|89;Pale Fire|85;If on a winter\u0027s night a traveler=If on a winters night a traveler|91;Codex Seraphinianus|93;The Voynich manuscript=Voynich manuscript|84;Finnegans Wake|88;The King in Yellow|83;Invisible Cities|87;The Library of Babel|90;The Invention of Morel|92;Roadside Picnic|81;Blindsight|85;Gormenghast|89;The Raw Shark Texts|94;S=Ship of Theseus|95;Flatland|80;The Neverending Story|71;Watership Down|69;Solaris|78;A Canticle for Leibowitz|90;The Master and Margarita|82",
    ],
  ];
  const topics = sets.map(([id, label, prompt, raw]) => ({
    id,
    label,
    prompt,
    sensitive: id === "history" || id === "disasters",
    entries: raw.split(";").map((row) => {
      const [names, r] = row.split("|"),
        aliases = names.split("=");
      return { name: aliases[0], aliases, rarity: Number(r), topic: id };
    }),
  }));
  const api = { topics, entries: topics.flatMap((t) => t.entries) };
  root.DeepLexicon = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);

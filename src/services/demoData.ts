import { buildCanonicalKey } from './ingestion';
import type {
  BoxdLensDataset,
  DiaryEntry,
  LetterboxdList,
  MetadataCache,
  ReviewEntry,
  WatchedFilm,
  WatchlistFilm,
} from '../types/letterboxd';

interface SeedFilm {
  title: string;
  year: number;
  director: string;
  countryIso: string;
  countryName: string;
  genres: string[];
  runtime: number;
  rating: number;
}

const CORE_SEEDS: SeedFilm[] = [
  { title: 'In the Mood for Love', year: 2000, director: 'Wong Kar-wai', countryIso: 'HK', countryName: 'Hong Kong', genres: ['Drama', 'Romance'], runtime: 98, rating: 5.0 },
  { title: 'Stalker', year: 1979, director: 'Andrei Tarkovsky', countryIso: 'RU', countryName: 'Russia', genres: ['Science Fiction', 'Drama'], runtime: 162, rating: 5.0 },
  { title: 'Parasite', year: 2019, director: 'Bong Joon Ho', countryIso: 'KR', countryName: 'South Korea', genres: ['Thriller', 'Drama', 'Comedy'], runtime: 132, rating: 5.0 },
  { title: 'Interstellar', year: 2014, director: 'Christopher Nolan', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Adventure', 'Drama'], runtime: 169, rating: 5.0 },
  { title: 'Once Upon a Time in Anatolia', year: 2011, director: 'Nuri Bilge Ceylan', countryIso: 'TR', countryName: 'Turkey', genres: ['Drama', 'Crime'], runtime: 157, rating: 5.0 },
  { title: 'Winter Sleep', year: 2014, director: 'Nuri Bilge Ceylan', countryIso: 'TR', countryName: 'Turkey', genres: ['Drama'], runtime: 196, rating: 4.5 },
  { title: 'The Wild Pear Tree', year: 2018, director: 'Nuri Bilge Ceylan', countryIso: 'TR', countryName: 'Turkey', genres: ['Drama'], runtime: 188, rating: 4.5 },
  { title: 'About Dry Grasses', year: 2023, director: 'Nuri Bilge Ceylan', countryIso: 'TR', countryName: 'Turkey', genres: ['Drama'], runtime: 197, rating: 4.5 },
  { title: 'Dune: Part Two', year: 2024, director: 'Denis Villeneuve', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Adventure'], runtime: 166, rating: 4.5 },
  { title: 'Arrival', year: 2016, director: 'Denis Villeneuve', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Drama'], runtime: 116, rating: 5.0 },
  { title: 'Blade Runner 2049', year: 2017, director: 'Denis Villeneuve', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Drama'], runtime: 164, rating: 4.5 },
  { title: 'Prisoners', year: 2013, director: 'Denis Villeneuve', countryIso: 'US', countryName: 'United States', genres: ['Thriller', 'Crime', 'Drama'], runtime: 153, rating: 4.5 },
  { title: 'Incendies', year: 2010, director: 'Denis Villeneuve', countryIso: 'CA', countryName: 'Canada', genres: ['Drama', 'War', 'Mystery'], runtime: 131, rating: 4.5 },
  { title: 'Oppenheimer', year: 2023, director: 'Christopher Nolan', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'History'], runtime: 181, rating: 4.5 },
  { title: 'The Prestige', year: 2006, director: 'Christopher Nolan', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Drama', 'Mystery', 'Science Fiction'], runtime: 130, rating: 4.5 },
  { title: 'Memento', year: 2000, director: 'Christopher Nolan', countryIso: 'US', countryName: 'United States', genres: ['Mystery', 'Thriller'], runtime: 113, rating: 4.5 },
  { title: 'Memories of Murder', year: 2003, director: 'Bong Joon Ho', countryIso: 'KR', countryName: 'South Korea', genres: ['Crime', 'Drama', 'Thriller'], runtime: 131, rating: 5.0 },
  { title: 'Mother', year: 2009, director: 'Bong Joon Ho', countryIso: 'KR', countryName: 'South Korea', genres: ['Crime', 'Drama', 'Mystery'], runtime: 129, rating: 4.0 },
  { title: 'Oldboy', year: 2003, director: 'Park Chan-wook', countryIso: 'KR', countryName: 'South Korea', genres: ['Drama', 'Thriller', 'Mystery'], runtime: 120, rating: 4.5 },
  { title: 'Decision to Leave', year: 2022, director: 'Park Chan-wook', countryIso: 'KR', countryName: 'South Korea', genres: ['Crime', 'Drama', 'Romance'], runtime: 138, rating: 4.5 },
  { title: 'The Handmaiden', year: 2016, director: 'Park Chan-wook', countryIso: 'KR', countryName: 'South Korea', genres: ['Thriller', 'Drama', 'Romance'], runtime: 145, rating: 4.5 },
  { title: 'Past Lives', year: 2023, director: 'Celine Song', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Romance'], runtime: 106, rating: 4.5 },
  { title: 'Anatomy of a Fall', year: 2023, director: 'Justine Triet', countryIso: 'FR', countryName: 'France', genres: ['Thriller', 'Mystery', 'Crime'], runtime: 151, rating: 4.5 },
  { title: 'Portrait of a Lady on Fire', year: 2019, director: 'Celine Sciamma', countryIso: 'FR', countryName: 'France', genres: ['Drama', 'Romance'], runtime: 122, rating: 5.0 },
  { title: 'La Haine', year: 1995, director: 'Mathieu Kassovitz', countryIso: 'FR', countryName: 'France', genres: ['Drama', 'Crime'], runtime: 98, rating: 4.5 },
  { title: 'The 400 Blows', year: 1959, director: 'Francois Truffaut', countryIso: 'FR', countryName: 'France', genres: ['Drama'], runtime: 99, rating: 4.5 },
  { title: 'Breathless', year: 1960, director: 'Jean-Luc Godard', countryIso: 'FR', countryName: 'France', genres: ['Drama', 'Crime'], runtime: 90, rating: 4.0 },
  { title: 'Amelie', year: 2001, director: 'Jean-Pierre Jeunet', countryIso: 'FR', countryName: 'France', genres: ['Comedy', 'Romance'], runtime: 122, rating: 4.0 },
  { title: 'Seven Samurai', year: 1954, director: 'Akira Kurosawa', countryIso: 'JP', countryName: 'Japan', genres: ['Action', 'Drama'], runtime: 207, rating: 5.0 },
  { title: 'High and Low', year: 1963, director: 'Akira Kurosawa', countryIso: 'JP', countryName: 'Japan', genres: ['Crime', 'Drama', 'Mystery'], runtime: 143, rating: 5.0 },
  { title: 'Ran', year: 1985, director: 'Akira Kurosawa', countryIso: 'JP', countryName: 'Japan', genres: ['Action', 'Drama', 'History'], runtime: 162, rating: 4.5 },
  { title: 'Spirited Away', year: 2001, director: 'Hayao Miyazaki', countryIso: 'JP', countryName: 'Japan', genres: ['Animation', 'Family', 'Fantasy'], runtime: 125, rating: 5.0 },
  { title: 'Princess Mononoke', year: 1997, director: 'Hayao Miyazaki', countryIso: 'JP', countryName: 'Japan', genres: ['Animation', 'Adventure', 'Fantasy'], runtime: 134, rating: 4.5 },
  { title: 'The Boy and the Heron', year: 2023, director: 'Hayao Miyazaki', countryIso: 'JP', countryName: 'Japan', genres: ['Animation', 'Adventure', 'Fantasy'], runtime: 124, rating: 4.0 },
  { title: 'Drive My Car', year: 2021, director: 'Ryusuke Hamaguchi', countryIso: 'JP', countryName: 'Japan', genres: ['Drama'], runtime: 179, rating: 4.5 },
  { title: 'Perfect Days', year: 2023, director: 'Wim Wenders', countryIso: 'JP', countryName: 'Japan', genres: ['Drama'], runtime: 124, rating: 4.5 },
  { title: 'Paris, Texas', year: 1984, director: 'Wim Wenders', countryIso: 'DE', countryName: 'Germany', genres: ['Drama'], runtime: 145, rating: 5.0 },
  { title: 'Wings of Desire', year: 1987, director: 'Wim Wenders', countryIso: 'DE', countryName: 'Germany', genres: ['Drama', 'Fantasy', 'Romance'], runtime: 128, rating: 4.5 },
  { title: 'The Lives of Others', year: 2006, director: 'Florian Henckel von Donnersmarck', countryIso: 'DE', countryName: 'Germany', genres: ['Drama', 'Thriller'], runtime: 137, rating: 4.5 },
  { title: 'All Quiet on the Western Front', year: 2022, director: 'Edward Berger', countryIso: 'DE', countryName: 'Germany', genres: ['War', 'Drama', 'Action'], runtime: 147, rating: 4.0 },
  { title: '8 1/2', year: 1963, director: 'Federico Fellini', countryIso: 'IT', countryName: 'Italy', genres: ['Drama', 'Fantasy'], runtime: 138, rating: 4.5 },
  { title: 'Cinema Paradiso', year: 1988, director: 'Giuseppe Tornatore', countryIso: 'IT', countryName: 'Italy', genres: ['Drama', 'Romance'], runtime: 124, rating: 4.5 },
  { title: 'La Chimera', year: 2023, director: 'Alice Rohrwacher', countryIso: 'IT', countryName: 'Italy', genres: ['Drama', 'Fantasy', 'Comedy'], runtime: 131, rating: 4.0 },
  { title: 'The Great Beauty', year: 2013, director: 'Paolo Sorrentino', countryIso: 'IT', countryName: 'Italy', genres: ['Drama'], runtime: 142, rating: 4.0 },
  { title: 'Bicycle Thieves', year: 1948, director: 'Vittorio De Sica', countryIso: 'IT', countryName: 'Italy', genres: ['Drama'], runtime: 89, rating: 4.5 },
  { title: 'Pan\'s Labyrinth', year: 2006, director: 'Guillermo del Toro', countryIso: 'ES', countryName: 'Spain', genres: ['Fantasy', 'Drama', 'War'], runtime: 118, rating: 4.5 },
  { title: 'Talk to Her', year: 2002, director: 'Pedro Almodovar', countryIso: 'ES', countryName: 'Spain', genres: ['Drama', 'Romance'], runtime: 112, rating: 4.0 },
  { title: 'Pain and Glory', year: 2019, director: 'Pedro Almodovar', countryIso: 'ES', countryName: 'Spain', genres: ['Drama'], runtime: 113, rating: 4.0 },
  { title: 'Roma', year: 2018, director: 'Alfonso Cuaron', countryIso: 'MX', countryName: 'Mexico', genres: ['Drama'], runtime: 135, rating: 4.5 },
  { title: 'Children of Men', year: 2006, director: 'Alfonso Cuaron', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Science Fiction', 'Drama', 'Thriller'], runtime: 109, rating: 5.0 },
  { title: 'Y Tu Mama Tambien', year: 2001, director: 'Alfonso Cuaron', countryIso: 'MX', countryName: 'Mexico', genres: ['Drama', 'Romance'], runtime: 106, rating: 4.0 },
  { title: 'City of God', year: 2002, director: 'Fernando Meirelles', countryIso: 'BR', countryName: 'Brazil', genres: ['Drama', 'Crime'], runtime: 130, rating: 5.0 },
  { title: 'I\'m Still Here', year: 2024, director: 'Walter Salles', countryIso: 'BR', countryName: 'Brazil', genres: ['Drama', 'History'], runtime: 137, rating: 4.5 },
  { title: 'The Secret in Their Eyes', year: 2009, director: 'Juan Jose Campanella', countryIso: 'AR', countryName: 'Argentina', genres: ['Crime', 'Drama', 'Mystery'], runtime: 129, rating: 4.5 },
  { title: 'Wild Tales', year: 2014, director: 'Damian Szifron', countryIso: 'AR', countryName: 'Argentina', genres: ['Drama', 'Thriller', 'Comedy'], runtime: 122, rating: 4.0 },
  { title: 'A Separation', year: 2011, director: 'Asghar Farhadi', countryIso: 'IR', countryName: 'Iran', genres: ['Drama'], runtime: 123, rating: 4.5 },
  { title: 'Taste of Cherry', year: 1997, director: 'Abbas Kiarostami', countryIso: 'IR', countryName: 'Iran', genres: ['Drama'], runtime: 95, rating: 4.5 },
  { title: 'Close-Up', year: 1990, director: 'Abbas Kiarostami', countryIso: 'IR', countryName: 'Iran', genres: ['Drama', 'Documentary'], runtime: 98, rating: 4.5 },
  { title: 'Persona', year: 1966, director: 'Ingmar Bergman', countryIso: 'SE', countryName: 'Sweden', genres: ['Drama'], runtime: 85, rating: 5.0 },
  { title: 'The Seventh Seal', year: 1957, director: 'Ingmar Bergman', countryIso: 'SE', countryName: 'Sweden', genres: ['Fantasy', 'Drama'], runtime: 96, rating: 4.5 },
  { title: 'Wild Strawberries', year: 1957, director: 'Ingmar Bergman', countryIso: 'SE', countryName: 'Sweden', genres: ['Drama'], runtime: 91, rating: 4.5 },
  { title: 'Another Round', year: 2020, director: 'Thomas Vinterberg', countryIso: 'DK', countryName: 'Denmark', genres: ['Comedy', 'Drama'], runtime: 117, rating: 4.0 },
  { title: 'The Hunt', year: 2012, director: 'Thomas Vinterberg', countryIso: 'DK', countryName: 'Denmark', genres: ['Drama'], runtime: 115, rating: 4.5 },
  { title: 'The Worst Person in the World', year: 2021, director: 'Joachim Trier', countryIso: 'NO', countryName: 'Norway', genres: ['Drama', 'Romance', 'Comedy'], runtime: 128, rating: 4.5 },
  { title: 'Fallen Leaves', year: 2023, director: 'Aki Kaurismaki', countryIso: 'FI', countryName: 'Finland', genres: ['Comedy', 'Drama', 'Romance'], runtime: 81, rating: 4.0 },
  { title: 'Cold War', year: 2018, director: 'Pawel Pawlikowski', countryIso: 'PL', countryName: 'Poland', genres: ['Drama', 'Romance', 'Music'], runtime: 89, rating: 4.0 },
  { title: 'Three Colours: Blue', year: 1993, director: 'Krzysztof Kieslowski', countryIso: 'PL', countryName: 'Poland', genres: ['Drama', 'Music'], runtime: 98, rating: 4.5 },
  { title: 'Three Colours: Red', year: 1994, director: 'Krzysztof Kieslowski', countryIso: 'PL', countryName: 'Poland', genres: ['Drama', 'Mystery', 'Romance'], runtime: 99, rating: 4.5 },
  { title: 'Solaris', year: 1972, director: 'Andrei Tarkovsky', countryIso: 'RU', countryName: 'Russia', genres: ['Drama', 'Science Fiction', 'Mystery'], runtime: 167, rating: 4.5 },
  { title: 'Mirror', year: 1975, director: 'Andrei Tarkovsky', countryIso: 'RU', countryName: 'Russia', genres: ['Drama', 'History'], runtime: 108, rating: 4.5 },
  { title: 'Come and See', year: 1985, director: 'Elem Klimov', countryIso: 'RU', countryName: 'Russia', genres: ['Drama', 'War'], runtime: 142, rating: 5.0 },
  { title: 'Chungking Express', year: 1994, director: 'Wong Kar-wai', countryIso: 'HK', countryName: 'Hong Kong', genres: ['Drama', 'Comedy', 'Romance'], runtime: 102, rating: 4.5 },
  { title: 'Fallen Angels', year: 1995, director: 'Wong Kar-wai', countryIso: 'HK', countryName: 'Hong Kong', genres: ['Action', 'Crime', 'Drama'], runtime: 99, rating: 4.0 },
  { title: 'Yi Yi', year: 2000, director: 'Edward Yang', countryIso: 'TW', countryName: 'Taiwan', genres: ['Drama'], runtime: 173, rating: 5.0 },
  { title: 'A Brighter Summer Day', year: 1991, director: 'Edward Yang', countryIso: 'TW', countryName: 'Taiwan', genres: ['Crime', 'Drama', 'Romance'], runtime: 237, rating: 4.5 },
  { title: 'Crouching Tiger, Hidden Dragon', year: 2000, director: 'Ang Lee', countryIso: 'TW', countryName: 'Taiwan', genres: ['Adventure', 'Drama', 'Action'], runtime: 120, rating: 4.0 },
  { title: 'Raise the Red Lantern', year: 1991, director: 'Zhang Yimou', countryIso: 'CN', countryName: 'China', genres: ['Drama'], runtime: 125, rating: 4.5 },
  { title: 'RRR', year: 2022, director: 'S. S. Rajamouli', countryIso: 'IN', countryName: 'India', genres: ['Action', 'Drama'], runtime: 187, rating: 4.0 },
  { title: 'Pather Panchali', year: 1955, director: 'Satyajit Ray', countryIso: 'IN', countryName: 'India', genres: ['Drama'], runtime: 125, rating: 4.5 },
  { title: 'All We Imagine as Light', year: 2024, director: 'Payal Kapadia', countryIso: 'IN', countryName: 'India', genres: ['Drama'], runtime: 118, rating: 4.0 },
  { title: 'Mad Max: Fury Road', year: 2015, director: 'George Miller', countryIso: 'AU', countryName: 'Australia', genres: ['Action', 'Adventure', 'Science Fiction'], runtime: 120, rating: 4.5 },
  { title: 'Picnic at Hanging Rock', year: 1975, director: 'Peter Weir', countryIso: 'AU', countryName: 'Australia', genres: ['Mystery', 'Drama'], runtime: 115, rating: 4.0 },
  { title: 'The Piano', year: 1993, director: 'Jane Campion', countryIso: 'NZ', countryName: 'New Zealand', genres: ['Drama', 'Romance'], runtime: 121, rating: 4.0 },
  { title: 'The Banshees of Inisherin', year: 2022, director: 'Martin McDonagh', countryIso: 'IE', countryName: 'Ireland', genres: ['Drama', 'Comedy'], runtime: 114, rating: 4.5 },
  { title: 'Aftersun', year: 2022, director: 'Charlotte Wells', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Drama'], runtime: 102, rating: 5.0 },
  { title: 'The Zone of Interest', year: 2023, director: 'Jonathan Glazer', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Drama', 'History', 'War'], runtime: 105, rating: 4.5 },
  { title: 'Under the Skin', year: 2013, director: 'Jonathan Glazer', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Thriller', 'Science Fiction', 'Drama'], runtime: 108, rating: 4.0 },
  { title: '2001: A Space Odyssey', year: 1968, director: 'Stanley Kubrick', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Science Fiction', 'Mystery', 'Adventure'], runtime: 149, rating: 5.0 },
  { title: 'Barry Lyndon', year: 1975, director: 'Stanley Kubrick', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Drama', 'Romance', 'War'], runtime: 185, rating: 5.0 },
  { title: 'The Shining', year: 1980, director: 'Stanley Kubrick', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Thriller'], runtime: 144, rating: 4.5 },
  { title: 'Dr. Strangelove', year: 1964, director: 'Stanley Kubrick', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Comedy', 'War'], runtime: 95, rating: 4.5 },
  { title: 'There Will Be Blood', year: 2007, director: 'Paul Thomas Anderson', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 158, rating: 5.0 },
  { title: 'Phantom Thread', year: 2017, director: 'Paul Thomas Anderson', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Romance'], runtime: 130, rating: 4.5 },
  { title: 'Magnolia', year: 1999, director: 'Paul Thomas Anderson', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 189, rating: 4.0 },
  { title: 'The Godfather', year: 1972, director: 'Francis Ford Coppola', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Crime'], runtime: 175, rating: 5.0 },
  { title: 'Apocalypse Now', year: 1979, director: 'Francis Ford Coppola', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'War'], runtime: 147, rating: 5.0 },
  { title: 'Goodfellas', year: 1990, director: 'Martin Scorsese', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Crime'], runtime: 145, rating: 4.5 },
  { title: 'Taxi Driver', year: 1976, director: 'Martin Scorsese', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama'], runtime: 114, rating: 4.5 },
  { title: 'Killers of the Flower Moon', year: 2023, director: 'Martin Scorsese', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'History', 'Drama'], runtime: 206, rating: 4.0 },
  { title: 'Mulholland Drive', year: 2001, director: 'David Lynch', countryIso: 'US', countryName: 'United States', genres: ['Thriller', 'Drama', 'Mystery'], runtime: 147, rating: 4.5 },
  { title: 'Blue Velvet', year: 1986, director: 'David Lynch', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama', 'Mystery'], runtime: 120, rating: 4.0 },
  { title: 'No Country for Old Men', year: 2007, director: 'Joel Coen', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama', 'Thriller'], runtime: 122, rating: 4.5 },
  { title: 'Fargo', year: 1996, director: 'Joel Coen', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama', 'Thriller'], runtime: 98, rating: 4.5 },
  { title: 'The Social Network', year: 2010, director: 'David Fincher', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 121, rating: 4.5 },
  { title: 'Zodiac', year: 2007, director: 'David Fincher', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama', 'Mystery'], runtime: 157, rating: 4.5 },
  { title: 'Se7en', year: 1995, director: 'David Fincher', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Mystery', 'Thriller'], runtime: 127, rating: 4.0 },
  { title: 'Moonlight', year: 2016, director: 'Barry Jenkins', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 111, rating: 4.5 },
  { title: 'Whiplash', year: 2014, director: 'Damien Chazelle', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Music'], runtime: 107, rating: 4.5 },
  { title: 'La La Land', year: 2016, director: 'Damien Chazelle', countryIso: 'US', countryName: 'United States', genres: ['Comedy', 'Drama', 'Romance'], runtime: 128, rating: 4.0 },
  { title: 'Eternal Sunshine of the Spotless Mind', year: 2004, director: 'Michel Gondry', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Drama', 'Romance'], runtime: 108, rating: 4.5 },
  { title: 'Her', year: 2013, director: 'Spike Jonze', countryIso: 'US', countryName: 'United States', genres: ['Romance', 'Science Fiction', 'Drama'], runtime: 126, rating: 4.5 },
  { title: 'The Grand Budapest Hotel', year: 2014, director: 'Wes Anderson', countryIso: 'US', countryName: 'United States', genres: ['Comedy', 'Drama'], runtime: 100, rating: 4.0 },
  { title: 'Fantastic Mr. Fox', year: 2009, director: 'Wes Anderson', countryIso: 'US', countryName: 'United States', genres: ['Animation', 'Comedy', 'Adventure'], runtime: 87, rating: 4.0 },
  { title: 'Get Out', year: 2017, director: 'Jordan Peele', countryIso: 'US', countryName: 'United States', genres: ['Mystery', 'Thriller', 'Horror'], runtime: 104, rating: 4.0 },
  { title: 'Nope', year: 2022, director: 'Jordan Peele', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Mystery', 'Science Fiction'], runtime: 130, rating: 3.5 },
  { title: 'Poor Things', year: 2023, director: 'Yorgos Lanthimos', countryIso: 'GR', countryName: 'Greece', genres: ['Science Fiction', 'Romance', 'Comedy'], runtime: 141, rating: 4.0 },
  { title: 'The Lobster', year: 2015, director: 'Yorgos Lanthimos', countryIso: 'GR', countryName: 'Greece', genres: ['Comedy', 'Drama', 'Romance'], runtime: 119, rating: 3.5 },
  { title: 'Dogtooth', year: 2009, director: 'Yorgos Lanthimos', countryIso: 'GR', countryName: 'Greece', genres: ['Drama'], runtime: 97, rating: 4.0 },
  { title: 'Anora', year: 2024, director: 'Sean Baker', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Comedy', 'Romance'], runtime: 139, rating: 4.5 },
  { title: 'The Florida Project', year: 2017, director: 'Sean Baker', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 111, rating: 4.0 },
  { title: 'The Brutalist', year: 2024, director: 'Brady Corbet', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 215, rating: 4.5 },
  { title: 'Conclave', year: 2024, director: 'Edward Berger', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Thriller', 'Drama', 'Mystery'], runtime: 120, rating: 4.0 },
  { title: 'Challengers', year: 2024, director: 'Luca Guadagnino', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Romance'], runtime: 131, rating: 4.0 },
  { title: 'Call Me by Your Name', year: 2017, director: 'Luca Guadagnino', countryIso: 'IT', countryName: 'Italy', genres: ['Romance', 'Drama'], runtime: 132, rating: 4.0 },
  { title: 'The Holdovers', year: 2023, director: 'Alexander Payne', countryIso: 'US', countryName: 'United States', genres: ['Comedy', 'Drama'], runtime: 133, rating: 4.5 },
  { title: 'Everything Everywhere All at Once', year: 2022, director: 'Daniel Kwan', countryIso: 'US', countryName: 'United States', genres: ['Action', 'Adventure', 'Science Fiction'], runtime: 139, rating: 4.0 },
  { title: 'Tar', year: 2022, director: 'Todd Field', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Music'], runtime: 158, rating: 4.5 },
  { title: 'Uncut Gems', year: 2019, director: 'Josh Safdie', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Thriller', 'Drama'], runtime: 135, rating: 4.0 },
  { title: 'Good Time', year: 2017, director: 'Josh Safdie', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Thriller', 'Drama'], runtime: 101, rating: 4.0 },
  { title: 'The Lighthouse', year: 2019, director: 'Robert Eggers', countryIso: 'CA', countryName: 'Canada', genres: ['Drama', 'Fantasy', 'Thriller'], runtime: 109, rating: 4.0 },
  { title: 'Nosferatu', year: 2024, director: 'Robert Eggers', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Fantasy'], runtime: 132, rating: 4.0 },
  { title: 'Midsommar', year: 2019, director: 'Ari Aster', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Drama', 'Mystery'], runtime: 148, rating: 3.5 },
  { title: 'Hereditary', year: 2018, director: 'Ari Aster', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Mystery', 'Thriller'], runtime: 127, rating: 4.0 },
  { title: 'The Substance', year: 2024, director: 'Coralie Fargeat', countryIso: 'FR', countryName: 'France', genres: ['Horror', 'Science Fiction'], runtime: 141, rating: 3.5 },
  { title: 'Titane', year: 2021, director: 'Julia Ducournau', countryIso: 'FR', countryName: 'France', genres: ['Drama', 'Thriller', 'Horror'], runtime: 108, rating: 3.5 },
  { title: 'Burning', year: 2018, director: 'Lee Chang-dong', countryIso: 'KR', countryName: 'South Korea', genres: ['Mystery', 'Drama', 'Thriller'], runtime: 148, rating: 4.5 },
  { title: 'Secret Sunshine', year: 2007, director: 'Lee Chang-dong', countryIso: 'KR', countryName: 'South Korea', genres: ['Drama'], runtime: 142, rating: 4.0 },
  { title: 'Shoplifters', year: 2018, director: 'Hirokazu Kore-eda', countryIso: 'JP', countryName: 'Japan', genres: ['Drama', 'Crime'], runtime: 121, rating: 4.5 },
  { title: 'Monster', year: 2023, director: 'Hirokazu Kore-eda', countryIso: 'JP', countryName: 'Japan', genres: ['Drama', 'Mystery'], runtime: 126, rating: 4.0 },
  { title: 'Tokyo Story', year: 1953, director: 'Yasujiro Ozu', countryIso: 'JP', countryName: 'Japan', genres: ['Drama'], runtime: 136, rating: 4.5 },
  { title: 'Harakiri', year: 1962, director: 'Masaki Kobayashi', countryIso: 'JP', countryName: 'Japan', genres: ['Action', 'Drama', 'History'], runtime: 133, rating: 5.0 },
  { title: 'Heat', year: 1995, director: 'Michael Mann', countryIso: 'US', countryName: 'United States', genres: ['Action', 'Crime', 'Drama'], runtime: 170, rating: 4.5 },
  { title: 'Collateral', year: 2004, director: 'Michael Mann', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Crime', 'Thriller'], runtime: 120, rating: 4.0 },
  { title: 'Blade Runner', year: 1982, director: 'Ridley Scott', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Drama', 'Thriller'], runtime: 118, rating: 4.5 },
  { title: 'Alien', year: 1979, director: 'Ridley Scott', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Horror', 'Science Fiction'], runtime: 117, rating: 4.5 },
  { title: 'Gladiator', year: 2000, director: 'Ridley Scott', countryIso: 'US', countryName: 'United States', genres: ['Action', 'Drama', 'Adventure'], runtime: 155, rating: 4.0 },
  { title: 'Jurassic Park', year: 1993, director: 'Steven Spielberg', countryIso: 'US', countryName: 'United States', genres: ['Adventure', 'Science Fiction'], runtime: 127, rating: 4.5 },
  { title: 'Schindler\'s List', year: 1993, director: 'Steven Spielberg', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'History', 'War'], runtime: 195, rating: 4.5 },
  { title: 'Jaws', year: 1975, director: 'Steven Spielberg', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Thriller', 'Adventure'], runtime: 124, rating: 4.0 },
  { title: 'The Matrix', year: 1999, director: 'Lana Wachowski', countryIso: 'US', countryName: 'United States', genres: ['Action', 'Science Fiction'], runtime: 136, rating: 4.5 },
  { title: 'Ex Machina', year: 2014, director: 'Alex Garland', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Drama', 'Science Fiction'], runtime: 108, rating: 4.0 },
  { title: 'Annihilation', year: 2018, director: 'Alex Garland', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Horror'], runtime: 115, rating: 3.5 },
  { title: 'Civil War', year: 2024, director: 'Alex Garland', countryIso: 'US', countryName: 'United States', genres: ['War', 'Action', 'Drama'], runtime: 109, rating: 3.5 },
  { title: 'Nightcrawler', year: 2014, director: 'Dan Gilroy', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama', 'Thriller'], runtime: 118, rating: 4.0 },
  { title: 'Drive', year: 2011, director: 'Nicolas Winding Refn', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Thriller', 'Crime'], runtime: 100, rating: 4.0 },
  { title: 'Sicario', year: 2015, director: 'Denis Villeneuve', countryIso: 'US', countryName: 'United States', genres: ['Action', 'Crime', 'Thriller'], runtime: 122, rating: 4.5 },
  { title: '12 Angry Men', year: 1957, director: 'Sidney Lumet', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 96, rating: 5.0 },
  { title: 'Dog Day Afternoon', year: 1975, director: 'Sidney Lumet', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama', 'Thriller'], runtime: 125, rating: 4.5 },
  { title: 'Network', year: 1976, director: 'Sidney Lumet', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 121, rating: 4.5 },
  { title: 'Chinatown', year: 1974, director: 'Roman Polanski', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Drama', 'Mystery'], runtime: 130, rating: 4.5 },
  { title: 'Vertigo', year: 1958, director: 'Alfred Hitchcock', countryIso: 'US', countryName: 'United States', genres: ['Mystery', 'Romance', 'Thriller'], runtime: 128, rating: 4.5 },
  { title: 'Rear Window', year: 1954, director: 'Alfred Hitchcock', countryIso: 'US', countryName: 'United States', genres: ['Thriller', 'Mystery'], runtime: 112, rating: 4.5 },
  { title: 'Psycho', year: 1960, director: 'Alfred Hitchcock', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Thriller', 'Mystery'], runtime: 109, rating: 4.0 },
  { title: 'Sunset Boulevard', year: 1950, director: 'Billy Wilder', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 110, rating: 4.5 },
  { title: 'The Apartment', year: 1960, director: 'Billy Wilder', countryIso: 'US', countryName: 'United States', genres: ['Comedy', 'Drama', 'Romance'], runtime: 125, rating: 4.5 },
  { title: 'Citizen Kane', year: 1941, director: 'Orson Welles', countryIso: 'US', countryName: 'United States', genres: ['Mystery', 'Drama'], runtime: 119, rating: 4.0 },
  { title: 'Casablanca', year: 1942, director: 'Michael Curtiz', countryIso: 'US', countryName: 'United States', genres: ['Drama', 'Romance'], runtime: 102, rating: 4.5 },
  { title: 'Singin\' in the Rain', year: 1952, director: 'Stanley Donen', countryIso: 'US', countryName: 'United States', genres: ['Comedy', 'Music', 'Romance'], runtime: 103, rating: 4.0 },
  { title: 'The Truman Show', year: 1998, director: 'Peter Weir', countryIso: 'US', countryName: 'United States', genres: ['Comedy', 'Drama'], runtime: 103, rating: 4.5 },
  { title: 'Dead Poets Society', year: 1989, director: 'Peter Weir', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 128, rating: 4.0 },
  { title: 'Before Sunrise', year: 1995, director: 'Richard Linklater', countryIso: 'AT', countryName: 'Austria', genres: ['Drama', 'Romance'], runtime: 101, rating: 4.5 },
  { title: 'Before Sunset', year: 2004, director: 'Richard Linklater', countryIso: 'FR', countryName: 'France', genres: ['Drama', 'Romance'], runtime: 80, rating: 4.5 },
  { title: 'Before Midnight', year: 2013, director: 'Richard Linklater', countryIso: 'GR', countryName: 'Greece', genres: ['Romance', 'Drama'], runtime: 109, rating: 4.0 },
  { title: 'Distant', year: 2002, director: 'Nuri Bilge Ceylan', countryIso: 'TR', countryName: 'Turkey', genres: ['Drama'], runtime: 110, rating: 4.0 },
  { title: 'Mustang', year: 2015, director: 'Deniz Gamze Erguven', countryIso: 'TR', countryName: 'Turkey', genres: ['Drama'], runtime: 97, rating: 4.0 },
  { title: 'Yol', year: 1982, director: 'Serif Goren', countryIso: 'TR', countryName: 'Turkey', genres: ['Drama'], runtime: 114, rating: 4.0 },
  { title: 'The Fall', year: 2006, director: 'Tarsem Singh', countryIso: 'ZA', countryName: 'South Africa', genres: ['Adventure', 'Fantasy', 'Drama'], runtime: 117, rating: 4.5 },
  { title: 'District 9', year: 2009, director: 'Neill Blomkamp', countryIso: 'ZA', countryName: 'South Africa', genres: ['Science Fiction'], runtime: 112, rating: 3.5 },
  { title: 'Capernaum', year: 2018, director: 'Nadine Labaki', countryIso: 'LB', countryName: 'Lebanon', genres: ['Drama'], runtime: 126, rating: 4.0 },
  { title: 'Uncle Boonmee Who Can Recall His Past Lives', year: 2010, director: 'Apichatpong Weerasethakul', countryIso: 'TH', countryName: 'Thailand', genres: ['Drama', 'Fantasy'], runtime: 114, rating: 3.5 },
  { title: 'The Raid', year: 2011, director: 'Gareth Evans', countryIso: 'ID', countryName: 'Indonesia', genres: ['Action', 'Thriller', 'Crime'], runtime: 101, rating: 4.0 },
  { title: 'Close', year: 2022, director: 'Lukas Dhont', countryIso: 'BE', countryName: 'Belgium', genres: ['Drama'], runtime: 104, rating: 4.0 },
  { title: '4 Months, 3 Weeks and 2 Days', year: 2007, director: 'Cristian Mungiu', countryIso: 'RO', countryName: 'Romania', genres: ['Drama'], runtime: 113, rating: 4.0 },
  { title: 'Son of Saul', year: 2015, director: 'Laszlo Nemes', countryIso: 'HU', countryName: 'Hungary', genres: ['Drama', 'War'], runtime: 107, rating: 4.0 },
  { title: 'The Turin Horse', year: 2011, director: 'Bela Tarr', countryIso: 'HU', countryName: 'Hungary', genres: ['Drama'], runtime: 146, rating: 3.5 },
  { title: 'Tenet', year: 2020, director: 'Christopher Nolan', countryIso: 'US', countryName: 'United States', genres: ['Action', 'Thriller', 'Science Fiction'], runtime: 150, rating: 3.0 },
  { title: 'Saltburn', year: 2023, director: 'Emerald Fennell', countryIso: 'GB', countryName: 'United Kingdom', genres: ['Drama', 'Comedy', 'Thriller'], runtime: 131, rating: 2.5 },
  { title: 'Rebel Moon', year: 2023, director: 'Zack Snyder', countryIso: 'US', countryName: 'United States', genres: ['Science Fiction', 'Action'], runtime: 134, rating: 1.5 },
  { title: 'Madame Web', year: 2024, director: 'S. J. Clarkson', countryIso: 'US', countryName: 'United States', genres: ['Action', 'Fantasy'], runtime: 116, rating: 1.0 },
  { title: 'The Batman', year: 2022, director: 'Matt Reeves', countryIso: 'US', countryName: 'United States', genres: ['Crime', 'Mystery', 'Thriller'], runtime: 176, rating: 4.0 },
  { title: 'Spider-Man: Across the Spider-Verse', year: 2023, director: 'Joaquim Dos Santos', countryIso: 'US', countryName: 'United States', genres: ['Animation', 'Action', 'Adventure'], runtime: 140, rating: 4.5 },
  { title: 'Inside Out 2', year: 2024, director: 'Kelsey Mann', countryIso: 'US', countryName: 'United States', genres: ['Animation', 'Family', 'Comedy'], runtime: 96, rating: 3.5 },
  { title: 'Furiosa: A Mad Max Saga', year: 2024, director: 'George Miller', countryIso: 'AU', countryName: 'Australia', genres: ['Action', 'Adventure', 'Science Fiction'], runtime: 148, rating: 3.5 },
  { title: 'Longlegs', year: 2024, director: 'Osgood Perkins', countryIso: 'US', countryName: 'United States', genres: ['Horror', 'Thriller', 'Crime'], runtime: 101, rating: 3.0 },
  { title: 'A Real Pain', year: 2024, director: 'Jesse Eisenberg', countryIso: 'US', countryName: 'United States', genres: ['Comedy', 'Drama'], runtime: 90, rating: 4.0 },
  { title: 'Flow', year: 2024, director: 'Gints Zilbalodis', countryIso: 'LV', countryName: 'Latvia', genres: ['Animation', 'Adventure', 'Family'], runtime: 85, rating: 4.5 },
  { title: 'Emilia Perez', year: 2024, director: 'Jacques Audiard', countryIso: 'FR', countryName: 'France', genres: ['Drama', 'Crime', 'Music'], runtime: 132, rating: 2.0 },
  { title: 'Sing Sing', year: 2023, director: 'Greg Kwedar', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 107, rating: 4.0 },
  { title: 'Nickel Boys', year: 2024, director: 'RaMell Ross', countryIso: 'US', countryName: 'United States', genres: ['Drama'], runtime: 140, rating: 4.5 },
];

const DEMO_REVIEWS_TEXT: Array<{ title: string; text: string }> = [
  {
    title: 'In the Mood for Love',
    text: 'Every corridor, noodle stall, and slow-motion glance feels like memory itself.\n\nChristopher Doyle\'s framing turns restraint into the loudest emotion on screen. Still unmatched after twenty-five years.',
  },
  {
    title: 'Once Upon a Time in Anatolia',
    text: 'A midnight procedural that gradually dissolves into a meditation on guilt, landscape, and bureaucracy.\n\nThe rolling apple shot alone justifies the entire runtime.',
  },
  {
    title: 'Dune: Part Two',
    text: 'Monolithic scale paired with genuine dread. The Giedi Prime infrared sequence is the boldest blockbuster set piece of the decade.',
  },
  {
    title: 'Perfect Days',
    text: 'Koji Yakusho says more in a quiet morning look at sunlight through leaves than most scripts manage in 120 pages. Pure cinema of presence.',
  },
  {
    title: 'Aftersun',
    text: 'Devastating because it never raises its voice. You only realize the weight of the camcorder footage when the final airport wave hits.',
  },
  {
    title: 'Stalker',
    text: 'Hypnotic sound design and waterlogged ruins that feel both ancient and alien. Three hours pass like a waking dream.',
  },
  {
    title: 'Anatomy of a Fall',
    text: 'A courtroom thriller that refuses easy certainty and instead dissects how language itself reshapes a marriage under scrutiny.',
  },
  {
    title: 'Flow',
    text: 'Zero dialogue, total emotional clarity. Watching a cat and a capybara navigate a flooded world felt like rediscovering silent cinema.',
  },
  {
    title: 'The Brutalist',
    text: 'Operatic, uncompromising, and visually staggering in VistaVision proportions. An epic about ambition and the cost of patronage.',
  },
  {
    title: 'Parasite',
    text: 'Clockwork precision from the first stairwell to the last. Every rewatch reveals another visual rhyme.',
  },
  {
    title: 'Arrival',
    text: 'Sci-fi built around linguistics and grief rather than spectacle. Max Richter\'s score over the montage still wrecks me.',
  },
  {
    title: 'Harakiri',
    text: 'Razor-sharp staging and righteous fury aimed straight at hollow honor codes. A masterclass in tension.',
  },
];

const DEMO_WATCHLIST: Array<{ title: string; year: number | null; dateAdded: string }> = [
  { title: 'The Odyssey', year: 2026, dateAdded: '2026-01-12' },
  { title: 'Dune: Messiah', year: null, dateAdded: '2026-02-04' },
  { title: 'Project Hail Mary', year: 2026, dateAdded: '2026-01-20' },
  { title: 'Sentimental Value', year: 2025, dateAdded: '2025-11-18' },
  { title: 'The Mastermind', year: 2025, dateAdded: '2025-12-03' },
  { title: 'La Dolce Vita', year: 1960, dateAdded: '2025-05-14' },
  { title: 'Satantango', year: 1994, dateAdded: '2025-06-02' },
  { title: 'Andrei Rublev', year: 1966, dateAdded: '2025-07-19' },
  { title: 'PlayTime', year: 1967, dateAdded: '2025-08-10' },
  { title: 'Le Samourai', year: 1967, dateAdded: '2025-08-22' },
  { title: 'A Woman Under the Influence', year: 1974, dateAdded: '2025-09-01' },
  { title: 'Cure', year: 1997, dateAdded: '2025-09-17' },
  { title: 'Beau Travail', year: 1999, dateAdded: '2025-10-05' },
  { title: 'The Battle of Algiers', year: 1966, dateAdded: '2025-10-19' },
  { title: 'Koyaanisqatsi', year: 1982, dateAdded: '2025-11-02' },
  { title: 'The Double Life of Veronique', year: 1991, dateAdded: '2025-11-28' },
  { title: 'Untitled Celine Sciamma Project', year: null, dateAdded: '2026-03-08' },
  { title: 'No Other Choice', year: 2025, dateAdded: '2025-12-19' },
  { title: 'Die, My Love', year: 2025, dateAdded: '2026-01-29' },
  { title: 'Bugonia', year: 2025, dateAdded: '2026-02-14' },
];

const DEMO_TAGS = ['theater', 'criterion', '4k', 'late-night', 'festival', 'imax', 'world-cinema', 'rewatch-club'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function createDemoData(): { dataset: BoxdLensDataset; metadataCache: MetadataCache } {
  const watched: WatchedFilm[] = [];
  const metadataCache: MetadataCache = {};
  const byTitle = new Map<string, WatchedFilm>();

  CORE_SEEDS.forEach((seed, index) => {
    const uri = `https://letterboxd.com/search/films/${encodeURIComponent(seed.title)}/`;
    const key = buildCanonicalKey(seed.title, seed.year, uri);
    const liked = index < 25;
    const film: WatchedFilm = {
      key,
      title: seed.title,
      year: seed.year,
      uri,
      dateAdded: formatDate(2024 + (index % 3), (index % 12) + 1, ((index * 3) % 27) + 1),
      rating: seed.rating,
      liked,
      rewatchCount: 0,
      watchCount: 0,
      lastWatchedDate: null,
      tags: [],
    };
    watched.push(film);
    byTitle.set(seed.title, film);

    metadataCache[key] = {
      tmdbId: 10000 + index,
      directors: [seed.director],
      countries: [{ iso: seed.countryIso, name: seed.countryName }],
      genres: seed.genres,
      runtime: seed.runtime,
      posterPath: null,
      source: 'demo',
      fetchedAt: '2026-01-01T00:00:00.000Z',
    };
  });

  const diary: DiaryEntry[] = [];
  const diaryDates: string[] = [];

  for (let m = 1; m <= 12; m += 1) {
    const days = [2, 6, 11, 15, 19, 24, 27];
    days.forEach((d) => {
      diaryDates.push(formatDate(2025, m, d));
    });
  }
  diaryDates.push(
    '2025-11-12',
    '2025-11-13',
    '2025-11-14',
    '2025-11-16',
    '2025-11-17',
    '2025-11-18',
  );
  for (let m = 1; m <= 11; m += 1) {
    diaryDates.push(formatDate(2026, m, 4));
    diaryDates.push(formatDate(2026, m, 18));
  }

  const totalLogs = Math.min(112, diaryDates.length);
  for (let i = 0; i < totalLogs; i += 1) {
    const film = watched[i % watched.length];
    const watchedDate = diaryDates[i];
    const rewatch = i % 5 === 0 && i > 10;
    const tagList = i % 3 === 0 ? [DEMO_TAGS[i % DEMO_TAGS.length]] : [];
    if (i % 7 === 0) {
      tagList.push(DEMO_TAGS[(i + 3) % DEMO_TAGS.length]);
    }

    film.watchCount += 1;
    if (rewatch) {
      film.rewatchCount += 1;
    }
    if (!film.lastWatchedDate || watchedDate > film.lastWatchedDate) {
      film.lastWatchedDate = watchedDate;
    }
    if (tagList.length > 0) {
      film.tags = Array.from(new Set([...film.tags, ...tagList]));
    }

    diary.push({
      id: `demo-diary-${i}`,
      filmKey: film.key,
      title: film.title,
      year: film.year,
      uri: film.uri,
      loggedDate: watchedDate,
      watchedDate,
      rating: film.rating,
      rewatch,
      tags: tagList,
    });
  }

  diary.sort((a, b) => b.watchedDate.localeCompare(a.watchedDate));

  const reviews: ReviewEntry[] = DEMO_REVIEWS_TEXT.map((item, idx) => {
    const film = byTitle.get(item.title) ?? watched[idx];
    const date = diary[idx * 4]?.watchedDate ?? '2026-04-12';
    return {
      id: `demo-review-${idx}`,
      filmKey: film.key,
      title: film.title,
      year: film.year,
      uri: film.uri,
      loggedDate: date,
      watchedDate: date,
      rating: film.rating,
      rewatch: idx % 4 === 0,
      review: item.text,
      tags: film.tags.slice(0, 2),
    };
  });

  const watchlist: WatchlistFilm[] = DEMO_WATCHLIST.map((item) => {
    const uri = `https://letterboxd.com/search/films/${encodeURIComponent(item.title)}/`;
    return {
      key: buildCanonicalKey(item.title, item.year, uri),
      title: item.title,
      year: item.year,
      uri,
      dateAdded: item.dateAdded,
    };
  });

  const lists: LetterboxdList[] = [
    {
      id: 'demo-list-1',
      name: 'Essential Slow Cinema',
      date: '2025-10-14',
      tags: ['arthouse', 'favorites'],
      url: `https://letterboxd.com/search/lists/${encodeURIComponent('Essential Slow Cinema')}/`,
      description: 'Meditative framing, patient pacing, and unforgettable landscapes.',
      items: watched.slice(0, 8).map((film, idx) => ({
        position: idx + 1,
        filmKey: film.key,
        title: film.title,
        year: film.year,
        uri: film.uri,
        description: '',
      })),
    },
    {
      id: 'demo-list-2',
      name: 'Best Sci-Fi of the 21st Century',
      date: '2026-02-09',
      tags: ['sci-fi', 'ranked'],
      url: `https://letterboxd.com/search/lists/${encodeURIComponent('Best Sci-Fi of the 21st Century')}/`,
      description: 'Philosophical, tactile, and visually ambitious science fiction.',
      items: watched
        .filter((f) => metadataCache[f.key]?.genres.includes('Science Fiction'))
        .slice(0, 8)
        .map((film, idx) => ({
          position: idx + 1,
          filmKey: film.key,
          title: film.title,
          year: film.year,
          uri: film.uri,
          description: '',
        })),
    },
  ];

  const topFour = watched.slice(0, 4).map((film) => ({
    key: film.key,
    title: film.title,
    year: film.year,
    uri: film.uri,
  }));

  const dataset: BoxdLensDataset = {
    version: 1,
    importedAt: new Date().toISOString(),
    isDemo: true,
    profile: {
      username: 'cinephile_demo',
      givenName: 'Alex',
      familyName: 'Rivera',
      dateJoined: '2021-03-14',
      location: 'Istanbul / London',
      website: '',
      bio: 'Tracking world cinema, late-night rewatches, and 35mm screenings.',
      pronoun: 'they/them',
      favoriteUris: topFour.map((f) => f.uri),
      favoriteFilms: topFour,
    },
    watched,
    diary,
    reviews,
    watchlist,
    lists,
    social: {
      likedFilmsCount: watched.filter((f) => f.liked).length,
      likedReviewsCount: 64,
      likedListsCount: 18,
      commentsCount: 29,
      listsCount: lists.length,
    },
    availableYears: [2026, 2025],
  };

  return { dataset, metadataCache };
}

export type Locale = 'en' | 'tr';

export type CountUnit =
  | 'film'
  | 'uniqueFilm'
  | 'ratedEntry'
  | 'rewatch'
  | 'day'
  | 'enrichedFilm'
  | 'log'
  | 'activeViewingDay'
  | 'country'
  | 'hour'
  | 'minute'
  | 'cachedFilm'
  | 'result'
  | 'revLike'
  | 'comment'
  | 'list';

export interface TourStepCopy {
  id: string;
  target: string;
  title: string;
  description: string;
}

export interface TranslationDictionary {
  common: {
    allTime: string;
    tba: string;
    guide: string;
    openGuide: string;
    upload: string;
    shareCard: string;
    settings: string;
    settingsAndBackup: string;
    skip: string;
    back: string;
    next: string;
    prev: string;
    open: string;
    showLess: string;
    languageSwitchAria: string;
    memberFallback: string;
    since: string;
    favorites: string;
    diarySuffix: string;
    hoursShort: string;
    daysShort: string;
    minutesShort: string;
  };
  tabs: {
    overview: string;
    habits: string;
    metadata: string;
    library: string;
  };
  tabsShort: {
    overview: string;
    habits: string;
    metadata: string;
    library: string;
  };
  units: Record<CountUnit, { one: string; other: string }>;
  monthsShort: readonly [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  weekdaysShort: readonly [string, string, string, string, string, string, string];
  genres: Record<string, string>;
  landing: {
    heroTitle: string;
    heroSubtitle: string;
    processing: string;
    dropHeadline: string;
    dropSubBefore: string;
    dropSubAnd: string;
    chooseFiles: string;
    tryDemo: string;
    returnToDashboard: string;
    returnToDemoDashboard: string;
    privacyNote: string;
    step1Label: string;
    step1Title: string;
    step1Body: string;
    step1BodyHighlight: string;
    step2Label: string;
    step2Title: string;
    step2Body: string;
    step2BodyHighlight: string;
    step3Label: string;
    step3Title: string;
    step3Body: string;
    whyZipTitle: string;
    whyZipBody: string;
    feature1Title: string;
    feature1Body: string;
    feature2Title: string;
    feature2Body: string;
    feature3Title: string;
    feature3Body: string;
  };
  tour: {
    stepCounter: string;
    closeAria: string;
    stepsAria: string;
    goToStepAria: string;
    exploreDemoAndTour: string;
    done: string;
    gotIt: string;
    landingSteps: TourStepCopy[];
    dashboardSteps: TourStepCopy[];
  };
  demoBanner: {
    label: string;
    exploringBefore: string;
    exploringAfter: string;
    uploadExport: string;
    dismissAria: string;
  };
  storageBanner: {
    exportBackup: string;
    dismissAria: string;
    quotaExceeded: string;
    saveError: string;
    invalidBackupFormat: string;
    emptyBackupData: string;
    invalidDataset: string;
    invalidMetadataCache: string;
  };
  overview: {
    totalWatchedCatalog: string;
    lifetimeUniqueWatched: string;
    diaryLogs: string;
    diarySublabel: string;
    averageRating: string;
    acrossPrefix: string;
    likedFilms: string;
    markedLikedCatalog: string;
    likedFilmsInYear: string;
    watchlistSize: string;
    queuedNext: string;
    rewatchRate: string;
    loggedSuffix: string;
    longestStreak: string;
    noStreakYet: string;
    totalWatchTime: string;
    fromPrefix: string;
    enrichToUnlock: string;
    topRatedFilms: string;
    noRatedFilms: string;
    quickHighlights: string;
    mostActiveMonth: string;
    noDiaryLogs: string;
    favoriteDecade: string;
    ratingVsLiked: string;
    likedAvg: string;
    otherAvg: string;
  };
  heatmap: {
    title: string;
    last365Days: string;
    subtitleSuffix: string;
    less: string;
    more: string;
    noFilmsLogged: string;
    emptyPrompt: string;
  };
  habits: {
    monthlyTitle: string;
    monthlySubtitleCapped: string;
    monthlySubtitleAll: string;
    split: string;
    total: string;
    noMonthlyDiary: string;
    firstWatch: string;
    rewatch: string;
    totalLogs: string;
    firstWatchVsRewatch: string;
    dayOfWeekPace: string;
    noWeekdayDiary: string;
    logs: string;
    ratingDistribution: string;
    ratingSubtitle: string;
    mean: string;
    median: string;
    films: string;
    decadeDistribution: string;
    decadeSubtitle: string;
    topDiaryTags: string;
    topTagsSubtitle: string;
    noTagsEmpty: string;
  };
  metadata: {
    unlockTitle: string;
    unlockBody: string;
    cardMapTitle: string;
    cardMapBody: string;
    cardDirectorsTitle: string;
    cardDirectorsBody: string;
    cardGenresTitle: string;
    cardGenresBody: string;
    enrichCatalogNow: string;
    enrichYearFirst: string;
    enrichEntireCatalog: string;
    connectTmdbKey: string;
    coverageTitle: string;
    pausedPrefix: string;
    fetchingPrefix: string;
    cachedNote: string;
    pause: string;
    resume: string;
    cancel: string;
    enrichMissing: string;
    enrichYearMissing: string;
    retryUnmatched: string;
    tmdbSettings: string;
    topCountries: string;
    mostWatchedDirectors: string;
    highestRatedDirectors: string;
    minFilmsPrefix: string;
    noDirectorsMatch: string;
    genreDistribution: string;
    runtimeInsights: string;
    uniqueCatalogRuntime: string;
    acrossUniqueFilmsSuffix: string;
    averageFilmLength: string;
    shortest: string;
    longest: string;
  };
  worldMap: {
    title: string;
    mappedOfflineSuffix: string;
    ariaLabel: string;
    avgRatingLabel: string;
    zeroFilmsLogged: string;
    emptyPrompt: string;
    clearSelectionAria: string;
  };
  library: {
    watchedTab: string;
    watchlistTab: string;
    reviewsTab: string;
    listsTab: string;
    searchWatched: string;
    searchWatchlist: string;
    searchReviews: string;
    searchLists: string;
    allRatings: string;
    rating5Only: string;
    ratingAndUp: string;
    allDecades: string;
    allDirectors: string;
    allCountries: string;
    allGenres: string;
    liked: string;
    rewatched: string;
    colFilm: string;
    colYear: string;
    colRating: string;
    colDirector: string;
    colCountry: string;
    colLastLogged: string;
    colFlags: string;
    colReleaseYear: string;
    colAddedWatchlist: string;
    colLink: string;
    openOnLetterboxdTitle: string;
    openOnLetterboxdAria: string;
    noWatchedMatches: string;
    noWatchlistMatches: string;
    noReviewMatches: string;
    noListMatches: string;
    pageOf: string;
    watchedOnPrefix: string;
    rewatchBadge: string;
    showAllPrefix: string;
  };
  shareCard: {
    modalTitle: string;
    modalSubtitle: string;
    closeAria: string;
    portraitLabel: string;
    landscapeLabel: string;
    downloadPng: string;
    copyImage: string;
    copied: string;
    copyFailed: string;
    shareNative: string;
    allTimeProfile: string;
    yearDiary: string;
    filmsWatched: string;
    diaryLogs: string;
    avgRating: string;
    longestStreak: string;
    topDecade: string;
    dayUpperOne: string;
    dayUpperOther: string;
    ratingDistTitle: string;
    ratingDistShort: string;
    topDirector: string;
    likedFilms: string;
    topCountry: string;
    rewatchRate: string;
    mostActiveMonth: string;
    watchlist: string;
    portraitFooter: string;
    landscapeFooter: string;
  };
  settings: {
    modalTitle: string;
    modalSubtitle: string;
    closeAria: string;
    languageTitle: string;
    languageSubtitle: string;
    tmdbTitle: string;
    tmdbWhy: string;
    tmdbGuideTitle: string;
    tmdbStep1: string;
    tmdbStep2: string;
    tmdbStep3: string;
    tmdbPlaceholder: string;
    saveAndVerify: string;
    detectedPrefix: string;
    v4Token: string;
    v3Key: string;
    verifying: string;
    verified: string;
    enrichWatchedCatalog: string;
    enrichYearFirst: string;
    enrichFullCatalog: string;
    storageTitle: string;
    usedLabel: string;
    exportBackup: string;
    importBackup: string;
    demoBackupNote: string;
    importFailed: string;
    clearTitle: string;
    clearLibraryOnly: string;
    clearLibraryAndCache: string;
  };
  uploadModal: {
    modalTitle: string;
    modalSubtitle: string;
    closeAria: string;
    processing: string;
    dropLabel: string;
    browseHint: string;
    parseError: string;
    noValidFiles: string;
  };
  tmdbErrors: {
    missingKey: string;
    unauthorized: string;
    rateLimit: string;
    networkError: string;
    apiError: string;
  };
  header: {
    filterByYearAria: string;
    backToHome: string;
  };
  errorBoundary: {
    title: string;
    fallbackMessage: string;
    reloadPage: string;
    resetLocalData: string;
  };
}

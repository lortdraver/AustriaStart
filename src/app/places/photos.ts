type PlacePhoto = {
  file: string;
  source: string;
  author: string;
  license: "CC BY-SA 4.0" | "CC BY 3.0";
};

const campus: PlacePhoto = {
  file: "campus.webp",
  source: "Alpen-Adria Universität Klagenfurt, Kärnten 01.jpg",
  author: "Naturpuur",
  license: "CC BY-SA 4.0",
};

const eastCampus: PlacePhoto = {
  file: "campus-east.webp",
  source: "Alpen-Adria Universität Klagenfurt, Zentraltrakt Ost, Kärnten.jpg",
  author: "Naturpuur",
  license: "CC BY-SA 4.0",
};

export const placePhotos: Partial<Record<string, PlacePhoto>> = {
  "aau-main-campus": campus,
  "aau-admissions-examinations-office": campus,
  "aau-zid-it-service-desk": campus,
  "aau-welcome-center": eastCampus,
  "aau-international-office": eastCampus,
  "oeh-klagenfurt": eastCampus,
  "klagenfurt-buergerservice-rathaus": {
    file: "rathaus.webp",
    source: "Klagenfurt Innere Stadt Neuer Platz Rathaus Ost-Ansicht 18102017 1657.jpg",
    author: "Johann Jaritz",
    license: "CC BY-SA 4.0",
  },
  "klinikum-klagenfurt": {
    file: "klinikum.webp",
    source: "Klinikum-Klagenfurt am Wörthersee.jpg",
    author: "Florian Fuchs",
    license: "CC BY 3.0",
  },
  "bfa-aussenstelle-klagenfurt": {
    file: "bfa-klagenfurt.webp",
    source: "Klagenfurt Innere Stadt Dr-Herrmann-Gasse 3 Benediktinerplatz 2 Finanzlandesdirektion 01092011 889.jpg",
    author: "Johann Jaritz",
    license: "CC BY-SA 4.0",
  },
  "bfa-regionaldirektion-kaernten": {
    file: "bfa-villach.webp",
    source: "Landespolizeidirektion Kärnten 1.jpg",
    author: "Samat",
    license: "CC BY-SA 4.0",
  },
};

export const photoLicenseUrls = {
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
};

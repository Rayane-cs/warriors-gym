export const gymInfo = {
  name: 'Warriors Gym',
  tagline: 'Ouled Fares • Chlef, Algérie',
  category: 'Salle de Sport & Fitness',
  address: '66HP+92C Warriors gym, Ouled Fares 02000, Algérie',
  landmark: 'À ~1 km de l’Université Hassiba Benbouali de Chlef',
  phoneDisplay: '+213 559 38 37 87',
  phoneHref: 'tel:+213559383787',
  // Paste your WhatsApp click-to-chat URL here (leave empty to fall back to phone call)
  whatsappHref: '',
  rating: {
    score: '4.4',
    reviews: 9
  },
  coordinates: {
    lat: 36.228448,
    lng: 1.2350077
  },
  links: {
    maps: 'https://maps.app.goo.gl/6w1LU4okLQCLzZY77',
    facebook: 'https://www.facebook.com/profile.php?id=100077509265355',
    instagram: 'https://www.instagram.com/warriors_gym.dz/?hl=en'
  },
  hours: [
    { day: 'Samedi', men: ['07:00 – 11:30', '16:30 – 23:30'], women: ['12:00 – 16:30'], time: '07:00 – 23:30', highlight: false },
    { day: 'Dimanche', men: ['07:00 – 11:30', '16:30 – 23:30'], women: ['12:00 – 16:30'], time: '07:00 – 23:30', highlight: false },
    { day: 'Lundi', men: ['12:00 – 23:30'], women: ['08:00 – 12:00'], time: '08:00 – 23:30', highlight: false },
    { day: 'Mardi', men: ['07:00 – 11:30', '16:30 – 23:30'], women: ['12:00 – 16:30'], time: '07:00 – 23:30', highlight: false },
    { day: 'Mercredi', men: ['07:00 – 11:30', '16:30 – 23:30'], women: ['12:00 – 16:30'], time: '07:00 – 23:30', highlight: false },
    { day: 'Jeudi', men: ['12:00 – 23:30'], women: ['08:00 – 12:00'], time: '08:00 – 23:30', highlight: false },
    { day: 'Vendredi', men: [], women: ['14:00 – 17:00'], time: '14:00 – 17:00 (Femmes uniquement)', highlight: true }
  ],
  pillars: [
    {
      index: '01',
      title: 'Musculation & Cardio',
      description:
        'Espace complet pour le renforcement musculaire, le cardio et la progression régulière.'
    },
    {
      index: '02',
      title: 'Séances Séparées Hommes / Femmes',
      description:
        'Créneaux dédiés 7j/7 pour les femmes et 6j/7 pour les hommes (fermé le vendredi pour les hommes).'
    },
    {
      index: '03',
      title: 'Proche de l’UHBC',
      description:
        'Situé à environ 1 km de l’Université Hassiba Benbouali de Chlef, facile d’accès à Ouled Fares.'
    }
  ],
  registrationFee: '500 DA',
  plans: [
    {
      name: '8 séances / mois',
      sessions: 8,
      price: '2,500 DA',
      studentPrice: '2,200 DA',
      savings: '300 DA',
      unit: 'DA / mois',
      featured: false,
      note: '+ 500 DA frais d’inscription • Carte étudiante requise pour le tarif étudiant'
    },
    {
      name: '12 séances / mois',
      sessions: 12,
      price: '3,000 DA',
      studentPrice: '2,600 DA',
      savings: '400 DA',
      unit: 'DA / mois',
      featured: false,
      note: '+ 500 DA frais d’inscription • Carte étudiante requise pour le tarif étudiant'
    },
    {
      name: '16 séances / mois',
      sessions: 16,
      price: '3,500 DA',
      studentPrice: '3,000 DA',
      savings: '500 DA',
      unit: 'DA / mois',
      featured: true,
      note: 'Meilleure offre • + 500 DA frais d’inscription • Carte étudiante requise'
    }
  ]
}

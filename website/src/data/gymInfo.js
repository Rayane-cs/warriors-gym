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
  // Paste your direct Google Maps share URL and Facebook page URL here
  links: {
    maps: '',
    facebook: 'https://www.facebook.com/profile.php?id=100077509265355',
    instagram: 'https://www.instagram.com/warriors_gym.dz/?hl=en'
  },
  hours: [
    { day: 'Samedi', time: '08:00 – 23:00', highlight: false },
    { day: 'Dimanche', time: '08:00 – 23:00', highlight: false },
    { day: 'Lundi', time: '08:00 – 23:00', highlight: false },
    { day: 'Mardi', time: '08:00 – 23:00', highlight: false },
    { day: 'Mercredi', time: '08:00 – 23:00', highlight: false },
    { day: 'Jeudi', time: '08:00 – 23:00', highlight: false },
    { day: 'Vendredi', time: '14:00 – 17:00', highlight: true }
  ],
  pillars: [
    {
      index: '01',
      title: 'Musculation & Force',
      description:
        'Espace pensé pour le renforcement, la prise de masse et la progression régulière (détails équipements à confirmer).'
    },
    {
      index: '02',
      title: 'Horaires Étendus',
      description:
        'Ouvert de 08:00 à 23:00 du samedi au jeudi pour s’entraîner avant ou après les cours et le travail.'
    },
    {
      index: '03',
      title: 'Proche de l’UHBC',
      description:
        'Situé à environ 1 km de l’Université Hassiba Benbouali de Chlef, facile d’accès à Ouled Fares.'
    }
  ],
  plans: [
    {
      name: 'Mensuel',
      price: 'À renseigner',
      unit: 'DZD / mois',
      featured: false,
      note: 'Accès libre selon les créneaux officiels'
    },
    {
      name: 'Trimestriel',
      price: 'À renseigner',
      unit: 'DZD / 3 mois',
      featured: true,
      note: 'Idéal pour un cycle de progression'
    },
    {
      name: 'Étudiant UHBC',
      price: 'À vérifier',
      unit: 'Tarif préférentiel',
      featured: false,
      note: 'À confirmer directement avec la salle'
    }
  ]
}

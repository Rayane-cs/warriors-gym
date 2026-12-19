export const SUPPORTED_LANGS = [
  { code: 'en', label: 'EN', dir: 'ltr' },
  { code: 'fr', label: 'FR', dir: 'ltr' },
  { code: 'ar', label: 'AR', dir: 'rtl' }
]

export const translations = {
  en: {
    brandAria: 'Warriors Gym Home',
    navAria: 'Primary navigation',
    nav: {
      about: 'About',
      hours: 'Hours',
      pricing: 'Pricing',
      location: 'Location',
      call: 'Call'
    },
    langAria: 'Select language',
    hero: {
      locationTag: 'Ouled Fares, Chlef',
      title: 'WARRIORS GYM',
      subtitle:
        'Built for strength, discipline, and real results. Train on your schedule with no compromises.',
      discover: 'Watch the tour',
      location: 'Location',
      scrollAria: 'Scroll down'
    },
    about: {
      kicker: 'Identity & Approach',
      title: 'Built for serious training',
      subBefore: 'Freely customize these blocks in ',
      subAfter: ' once you confirm equipment and session schedules with the gym.',
      pillars: [
        {
          index: '01',
          title: 'Strength & Lifting',
          description:
            'A space focused on strength training, muscle building, and steady progression (equipment details to be confirmed).'
        },
        {
          index: '02',
          title: 'Extended Hours',
          description:
            'Open from 08:00 to 23:00 Saturday through Thursday so you can train before or after classes and work.'
        },
        {
          index: '03',
          title: 'Near UHBC Campus',
          description:
            'Located about 1 km from Hassiba Benbouali University of Chlef, easy to reach in Ouled Fares.'
        }
      ]
    },
    hours: {
      kicker: 'Weekly Schedule',
      title: 'Opening Hours',
      sub: 'Hours sourced from the public MaWilaya listing — please confirm directly with the gym (including Men / Women time slots).',
      items: [
        { day: 'Saturday', time: '08:00 – 23:00', highlight: false },
        { day: 'Sunday', time: '08:00 – 23:00', highlight: false },
        { day: 'Monday', time: '08:00 – 23:00', highlight: false },
        { day: 'Tuesday', time: '08:00 – 23:00', highlight: false },
        { day: 'Wednesday', time: '08:00 – 23:00', highlight: false },
        { day: 'Thursday', time: '08:00 – 23:00', highlight: false },
        { day: 'Friday', time: '14:00 – 17:00', highlight: true }
      ]
    },
    pricing: {
      kicker: 'Memberships',
      title: 'Plans & Pricing',
      sub: 'Placeholders ready for official DZD membership rates from Facebook or directly from the gym owner.',
      popularBadge: 'Popular',
      plans: [
        {
          name: 'Monthly',
          price: 'TBD',
          unit: 'DZD / month',
          featured: false,
          note: 'Open gym access according to official time slots'
        },
        {
          name: 'Quarterly',
          price: 'TBD',
          unit: 'DZD / 3 months',
          featured: true,
          note: 'Ideal for a structured progression cycle'
        },
        {
          name: 'UHBC Student',
          price: 'Check in',
          unit: 'Special rate',
          featured: false,
          note: 'Confirm eligibility directly at the front desk'
        }
      ]
    },
    location: {
      kicker: 'Find Us',
      title: 'Location',
      address: '66HP+92C Warriors Gym, Ouled Fares 02000, Algeria',
      landmark: '~1 km from Hassiba Benbouali University of Chlef',
      mapTitle: 'Warriors Gym Ouled Fares Map'
    },
    cta: {
      title: 'Claim your spot on the floor.',
      description:
        'Call Warriors Gym now to lock in current rates, confirm today’s time slots, and start training tonight.'
    },
    footer: {
      location: 'Ouled Fares, Chlef'
    }
  },

  fr: {
    brandAria: 'Warriors Gym Accueil',
    navAria: 'Navigation principale',
    nav: {
      about: 'À propos',
      hours: 'Horaires',
      pricing: 'Tarifs',
      location: 'Localisation',
      call: 'Appeler'
    },
    langAria: 'Choisir la langue',
    hero: {
      locationTag: 'Ouled Fares, Chlef',
      title: 'WARRIORS GYM',
      subtitle:
        'Pensé pour la force, la discipline et les vrais résultats. Entraînez-vous selon vos horaires, sans compromis.',
      discover: 'Voir la visite',
      location: 'Localisation',
      scrollAria: 'Défiler vers le bas'
    },
    about: {
      kicker: 'Identité & Approche',
      title: 'Pensé pour l’entraînement sérieux',
      subBefore: 'Modifiez librement ces blocs dans ',
      subAfter: ' dès que vous aurez confirmé les équipements et les séances avec la salle.',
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
      ]
    },
    hours: {
      kicker: 'Planning Hebdomadaire',
      title: 'Horaires d’ouverture',
      sub: 'Horaires issus du listing public MaWilaya — à confirmer avec la salle (notamment les créneaux Hommes / Femmes).',
      items: [
        { day: 'Samedi', time: '08:00 – 23:00', highlight: false },
        { day: 'Dimanche', time: '08:00 – 23:00', highlight: false },
        { day: 'Lundi', time: '08:00 – 23:00', highlight: false },
        { day: 'Mardi', time: '08:00 – 23:00', highlight: false },
        { day: 'Mercredi', time: '08:00 – 23:00', highlight: false },
        { day: 'Jeudi', time: '08:00 – 23:00', highlight: false },
        { day: 'Vendredi', time: '14:00 – 17:00', highlight: true }
      ]
    },
    pricing: {
      kicker: 'Abonnements',
      title: 'Formules & Tarifs',
      sub: 'Emplacements prêts à accueillir les tarifs officiels en DZD récupérés sur Facebook ou auprès du propriétaire.',
      popularBadge: 'Populaire',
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
    },
    location: {
      kicker: 'Nous Trouver',
      title: 'Localisation',
      address: '66HP+92C Warriors Gym, Ouled Fares 02000, Algérie',
      landmark: 'À ~1 km de l’Université Hassiba Benbouali de Chlef',
      mapTitle: 'Carte Warriors Gym Ouled Fares'
    },
    cta: {
      title: 'Prêt à passer à l’action ?',
      description:
        'Appelez Warriors Gym directement pour connaître les tarifs actuels, les créneaux disponibles et démarrer dès aujourd’hui.'
    },
    footer: {
      location: 'Ouled Fares, Chlef'
    }
  },

  ar: {
    brandAria: 'الصفحة الرئيسية لووريورز جيم',
    navAria: 'التنقل الرئيسي',
    nav: {
      about: 'من نحن',
      hours: 'الأوقات',
      pricing: 'الأسعار',
      location: 'الموقع',
      call: 'اتصل'
    },
    langAria: 'اختر اللغة',
    hero: {
      locationTag: 'أولاد فارس، الشلف',
      title: 'WARRIORS GYM',
      subtitle: 'مصمم للقوة والانضباط والنتائج الحقيقية. تدرب وفق جدولك دون أي تنازلات.',
      discover: 'شاهد الجولة',
      location: 'الموقع',
      scrollAria: 'انتقل للأسفل'
    },
    about: {
      kicker: 'الهوية والأسلوب',
      title: 'مصمم للتدريب الجاد',
      subBefore: 'يمكنك تعديل هذه المعلومات بحرية في ',
      subAfter: ' فور تأكيد المعدات والحصص مع القاعة.',
      pillars: [
        {
          index: '01',
          title: 'كمال الأجسام والقوة',
          description: 'مساحة مخصصة للتقوية وبناء العضلات والتطور المستمر (تفاصيل المعدات قيد التأكيد).'
        },
        {
          index: '02',
          title: 'أوقات عمل ممتدة',
          description: 'مفتوح من 08:00 إلى 23:00 من السبت إلى الخميس لتتمرن قبل أو بعد الدراسة والعمل.'
        },
        {
          index: '03',
          title: 'قريب من جامعة الشلف',
          description: 'يقع على بعد حوالي 1 كم من جامعة حسيبة بن بوعلي بالشلف، ويسهل الوصول إليه في أولاد فارس.'
        }
      ]
    },
    hours: {
      kicker: 'الجدول الأسبوعي',
      title: 'أوقات العمل',
      sub: 'الأوقات مأخوذة من دليل MaWilaya العام — يرجى التأكيد مباشرة مع القاعة (بما في ذلك أوقات الرجال والنساء).',
      items: [
        { day: 'السبت', time: '08:00 – 23:00', highlight: false },
        { day: 'الأحد', time: '08:00 – 23:00', highlight: false },
        { day: 'الاثنين', time: '08:00 – 23:00', highlight: false },
        { day: 'الثلاثاء', time: '08:00 – 23:00', highlight: false },
        { day: 'الأربعاء', time: '08:00 – 23:00', highlight: false },
        { day: 'الخميس', time: '08:00 – 23:00', highlight: false },
        { day: 'الجمعة', time: '14:00 – 17:00', highlight: true }
      ]
    },
    pricing: {
      kicker: 'الاشتراكات',
      title: 'العروض والأسعار',
      sub: 'مساحات جاهزة لعرض الأسعار الرسمية بالدينار الجزائري بعد تأكيدها من فيسبوك أو صاحب القاعة.',
      popularBadge: 'الأكثر طلباً',
      plans: [
        {
          name: 'شهري',
          price: 'قريباً',
          unit: 'دج / شهر',
          featured: false,
          note: 'دخول حر حسب الأوقات الرسمية'
        },
        {
          name: 'ثلاثي (3 أشهر)',
          price: 'قريباً',
          unit: 'دج / 3 أشهر',
          featured: true,
          note: 'مثالي لبرنامج تطور متكامل'
        },
        {
          name: 'طالب جامعة الشلف',
          price: 'للاستفسار',
          unit: 'سعر تفضيلي',
          featured: false,
          note: 'يرجى التأكيد مباشرة في الاستقبال'
        }
      ]
    },
    location: {
      kicker: 'موقعنا',
      title: 'الموقع على الخريطة',
      address: '66HP+92C Warriors Gym، أولاد فارس 02000، الجزائر',
      landmark: 'على بعد ~1 كم من جامعة حسيبة بن بوعلي بالشلف',
      mapTitle: 'خريطة ووريورز جيم أولاد فارس'
    },
    cta: {
      title: 'مستعد للبدء اليوم؟',
      description: 'اتصل بووريورز جيم مباشرة لمعرفة الأسعار الحالية والأوقات المتاحة وابدأ التمرين فوراً.'
    },
    footer: {
      location: 'أولاد فارس، الشلف'
    }
  }
}

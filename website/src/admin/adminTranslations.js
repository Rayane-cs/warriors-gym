export const ADMIN_LANGS = ['en', 'fr', 'ar']

export const DAY_LABELS = {
  sat: { en: 'Saturday', fr: 'Samedi', ar: 'السبت' },
  sun: { en: 'Sunday', fr: 'Dimanche', ar: 'الأحد' },
  mon: { en: 'Monday', fr: 'Lundi', ar: 'الاثنين' },
  tue: { en: 'Tuesday', fr: 'Mardi', ar: 'الثلاثاء' },
  wed: { en: 'Wednesday', fr: 'Mercredi', ar: 'الأربعاء' },
  thu: { en: 'Thursday', fr: 'Jeudi', ar: 'الخميس' },
  fri: { en: 'Friday', fr: 'Vendredi', ar: 'الجمعة' }
}

export const adminTranslations = {
  en: {
    brand: 'WARRIORS GYM',
    subtitle: 'Owner Dashboard',
    backToSite: 'Back to website',
    configMissingTitle: 'Supabase is not configured yet',
    configMissingBody: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your environment variables, then reload.',
    loginTitle: 'Owner Sign In',
    loginSub: 'Sign in with your email and password. Two-factor authentication (TOTP) is required to save changes.',
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in',
    signingIn: 'Signing in…',
    forgotPassword: 'Forgot password?',
    resetTitle: 'Reset password',
    resetSub: 'Enter your owner email to receive a password reset link.',
    sendReset: 'Send reset link',
    sendingReset: 'Sending…',
    backToLogin: 'Back to sign in',
    resetSent: 'If that email exists, a reset link has been sent.',
    resetRateLimited: 'Too many reset requests. Please wait a few minutes and try again.',
    languageAria: 'Language',
    dashboardNavAria: 'Dashboard sections',
    quickTourAria: 'Quick tour',
    loadingContent: 'Loading dashboard data…',
    closedAllDay: 'Closed all day',
    planSingular: 'Plan',
    contactLinksTitle: 'Contact & Social Links',
    mfaEnrollTitle: 'Set up Two-Factor Auth (Required)',
    mfaEnrollSub: 'Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code.',
    mfaManualKey: 'Manual setup key',
    mfaVerifyTitle: 'Two-Factor Verification',
    mfaVerifySub: 'Enter the 6-digit code from your authenticator app to unlock editing.',
    mfaCode: '6-digit code',
    verifyCode: 'Verify & Unlock',
    verifying: 'Verifying…',
    enrollStart: 'Generate QR code',
    aal2Badge: '2FA VERIFIED',
    logout: 'Sign out',
    helpBtn: 'Help',
    close: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    retry: 'Retry',
    skip: 'Skip tour',
    next: 'Next',
    back: 'Back',
    done: 'Finish',
    tabs: {
      hours: 'Hours',
      plans: 'Plans',
      info: 'Gym Info',
      preview: 'Preview'
    },
    men: 'Men',
    women: 'Women',
    menClosed: 'Men closed this day',
    womenClosed: 'Women closed this day',
    closedLabel: 'Closed',
    addSlot: '+ Add slot',
    remove: 'Remove',
    removeSlotAria: 'Remove time slot',
    start: 'Start',
    end: 'End',
    type: 'Group',
    registrationFee: 'Registration fee',
    sessionsPerMonth: 'Sessions / month',
    standardPrice: 'Standard price',
    studentPrice: 'Student price',
    bestValue: 'Best value badge',
    studentSavings: 'Student savings',
    studentPerSession: 'Student per session',
    addPlan: '+ Add plan',
    addressTitle: 'Address (all 3 languages)',
    landmarkTitle: 'Nearby landmark (all 3 languages)',
    phoneDisplay: 'Phone display',
    phoneHref: 'Phone call link',
    whatsappHref: 'WhatsApp link',
    mapsUrl: 'Google Maps link',
    instagramUrl: 'Instagram link',
    facebookUrl: 'Facebook link',
    youtubeUrl: 'YouTube link',
    optionalHttps: 'Optional — leave empty or use https://',
    langEn: 'English',
    langFr: 'French',
    langAr: 'Arabic',
    previewTitle: 'Preview before saving',
    previewNote: 'Changed values are highlighted below (old → new). Review before publishing.',
    noChangesPreview: 'No changes compared to the last saved version.',
    registrationFeeLabel: 'Registration fee',
    lastSavedPrefix: 'Last saved',
    neverSaved: 'Not saved yet',
    unsavedBadge: 'Unsaved changes',
    save: 'Save changes',
    saving: 'Saving…',
    savedBtn: 'Saved ✓',
    undo: 'Undo last change',
    undoing: 'Restoring…',
    noHistory: 'No previous version yet.',
    hints: {
      closedDay: 'Checking closed removes that group’s time slots for this day.',
      registrationFee: 'One-time fee in Algerian Dinars (DA), charged when a member subscribes.',
      studentPrice: 'Must be a positive number and less than or equal to the standard price.',
      phoneHref: 'Use tel: followed by the country code and digits only (e.g. tel:+213559383787).',
      httpsOptional: 'Leave empty to hide/fall back, or paste a full https:// link.',
      translatable: 'Fill in all 3 languages so visitors see the right text in EN, FR, and AR.'
    },
    validation: {
      fixErrorsBeforeSave: 'Please fix the highlighted fields before saving.',
      missingTime: 'Enter both a start and end time.',
      endBeforeStart: 'End time must be after start time.',
      overlap: 'This time slot overlaps another slot on the same day.',
      invalidSessions: 'Enter a whole number of sessions between 1 and 100.',
      invalidPrice: 'Enter a positive whole price greater than 0.',
      invalidPriceMax: 'Price must be 100,000 DA or less.',
      studentHigher: 'Student price cannot be higher than the standard price.',
      invalidFee: 'Registration fee must be a whole number (0 or greater).',
      invalidFeeMax: 'Registration fee must be 100,000 DA or less.',
      requiredField: 'This field is required.',
      maxLength: 'Must be at most {max} characters.',
      controlChars: 'Invalid control characters are not allowed.',
      invalidPhoneDisplay: 'Enter a valid phone number (digits, spaces, +, -, or parentheses).',
      invalidPhoneHref: 'Use tel: followed by 6–20 digits (optional leading +), e.g. tel:+213559383787.',
      invalidHttpsUrl: 'Must be a valid https:// URL (including a domain name).'
    },
    toasts: {
      saving: 'Saving changes…',
      saved: 'Changes saved. The live website can take about 10 seconds to update.',
      failed: 'Could not save changes. Check your connection and try again.',
      undone: 'Previous version restored. The live website can take about 10 seconds to update.',
      sessionExpired: 'Your session expired. Please sign in again to continue.',
      offline: 'You are offline. Reconnect to save or undo changes.',
      loadedFallback: 'Could not reach the API — loaded default values.'
    },
    errors: {
      invalidCredentials: 'Incorrect email or password. Please try again.',
      tooManyAttempts: 'Too many attempts. Please wait a few minutes and try again.',
      invalidMfaCode: "That code didn't work. Check your authenticator app and try again.",
      mfaSetupFailed: 'Could not start two-factor setup. Please try again.',
      accessDenied: 'You do not have permission to perform this action.',
      unexpected: 'Something went wrong. Please try again in a moment.'
    },
    confirmations: {
      removeSlotTitle: 'Remove this time slot?',
      removeSlotBody: 'This removes the selected session window from your draft. You can undo before saving.',
      removePlanTitle: 'Remove this plan?',
      removePlanBody: 'This removes the plan from your draft. It will only disappear live after you save.',
      undoTitle: 'Undo the last saved change?',
      undoBody: 'This restores the previous saved version and replaces the current live content.',
      leaveTitle: 'Discard unsaved changes?',
      leaveBody: 'You have unsaved edits. If you leave now, those changes will be lost.',
      logoutTitle: 'Sign out with unsaved changes?',
      logoutBody: 'You have unsaved edits. If you sign out now, those changes will be lost.'
    },
    tour: {
      stepOf: 'Step {current} of {total}',
      steps: [
        {
          target: 'hours',
          title: 'Hours',
          body: 'Adjust Men and Women time slots for each day, or mark a group closed for that day.'
        },
        {
          target: 'plans',
          title: 'Plans & Prices',
          body: 'Update monthly sessions, standard and student prices, and the registration fee.'
        },
        {
          target: 'info',
          title: 'Gym Info',
          body: 'Edit address, landmark (EN/FR/AR), phone, WhatsApp, map, and social links.'
        },
        {
          target: 'preview',
          title: 'Preview',
          body: 'Review every changed value (old → new) before publishing.'
        },
        {
          target: 'save',
          title: 'Save Changes',
          body: 'Publish your edits. The live site updates within about 10 seconds.'
        },
        {
          target: 'undo',
          title: 'Undo',
          body: 'Made a mistake? Restore the previous saved version in one tap.'
        }
      ]
    },
    help: {
      title: 'Dashboard Help',
      replayTour: 'Replay quick tour',
      items: [
        {
          q: 'How do I change a price?',
          a: 'Open the Plans tab, edit the Standard or Student price (or Registration fee), check Preview to confirm old → new values, then tap Save changes.'
        },
        {
          q: 'How do I change opening hours?',
          a: 'Open the Hours tab, adjust start/end times or toggle Men/Women closed for a day. Overlapping or reversed times are flagged right under the row before you can save.'
        },
        {
          q: 'How do I undo a mistake?',
          a: 'Before saving, reload or discard changes. After saving, tap Undo last change in the bottom bar and confirm to restore the previous version.'
        },
        {
          q: 'What if I lose my authenticator phone?',
          a: 'Your developer can reset your MFA factor directly inside Supabase Dashboard → Authentication → Users → select your owner account → MFA factors → Remove, then you can scan a new QR code on your next login.'
        }
      ]
    }
  },
  fr: {
    brand: 'WARRIORS GYM',
    subtitle: 'Espace Propriétaire',
    backToSite: 'Retour au site',
    configMissingTitle: 'Supabase n’est pas encore configuré',
    configMissingBody: 'Ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans vos variables d’environnement, puis rechargez.',
    loginTitle: 'Connexion Propriétaire',
    loginSub: 'Connectez-vous avec votre e-mail et mot de passe. La double authentification (TOTP) est obligatoire pour enregistrer.',
    email: 'E-mail',
    password: 'Mot de passe',
    signIn: 'Se connecter',
    signingIn: 'Connexion…',
    forgotPassword: 'Mot de passe oublié ?',
    resetTitle: 'Réinitialiser le mot de passe',
    resetSub: 'Entrez votre e-mail propriétaire pour recevoir un lien de réinitialisation.',
    sendReset: 'Envoyer le lien',
    sendingReset: 'Envoi…',
    backToLogin: 'Retour à la connexion',
    resetSent: 'Si cet e-mail existe, un lien de réinitialisation a été envoyé.',
    resetRateLimited: 'Trop de demandes de réinitialisation. Veuillez patienter quelques minutes et réessayer.',
    languageAria: 'Langue',
    dashboardNavAria: 'Sections du tableau de bord',
    quickTourAria: 'Guide rapide',
    loadingContent: 'Chargement des données…',
    closedAllDay: 'Fermé toute la journée',
    planSingular: 'Formule',
    contactLinksTitle: 'Contact et réseaux sociaux',
    mfaEnrollTitle: 'Configurer la double authentification (Obligatoire)',
    mfaEnrollSub: 'Scannez ce QR code avec Google Authenticator, Authy ou 1Password, puis saisissez le code à 6 chiffres.',
    mfaManualKey: 'Clé manuelle',
    mfaVerifyTitle: 'Vérification en deux étapes',
    mfaVerifySub: 'Saisissez le code à 6 chiffres de votre application d’authentification.',
    mfaCode: 'Code à 6 chiffres',
    verifyCode: 'Vérifier et déverrouiller',
    verifying: 'Vérification…',
    enrollStart: 'Générer le QR code',
    aal2Badge: '2FA VÉRIFIÉE',
    logout: 'Déconnexion',
    helpBtn: 'Aide',
    close: 'Fermer',
    cancel: 'Annuler',
    confirm: 'Confirmer',
    retry: 'Réessayer',
    skip: 'Passer',
    next: 'Suivant',
    back: 'Précédent',
    done: 'Terminer',
    tabs: {
      hours: 'Horaires',
      plans: 'Tarifs',
      info: 'Infos Salle',
      preview: 'Aperçu'
    },
    men: 'Hommes',
    women: 'Femmes',
    menClosed: 'Hommes fermé ce jour',
    womenClosed: 'Femmes fermé ce jour',
    closedLabel: 'Fermé',
    addSlot: '+ Ajouter un créneau',
    remove: 'Supprimer',
    removeSlotAria: 'Supprimer ce créneau',
    start: 'Début',
    end: 'Fin',
    type: 'Groupe',
    registrationFee: 'Frais d’inscription',
    sessionsPerMonth: 'Séances / mois',
    standardPrice: 'Tarif standard',
    studentPrice: 'Tarif étudiant',
    bestValue: 'Badge meilleur choix',
    studentSavings: 'Économie étudiant',
    studentPerSession: 'Étudiant par séance',
    addPlan: '+ Ajouter une formule',
    addressTitle: 'Adresse (3 langues)',
    landmarkTitle: 'Repère à proximité (3 langues)',
    phoneDisplay: 'Téléphone affiché',
    phoneHref: 'Lien d’appel',
    whatsappHref: 'Lien WhatsApp',
    mapsUrl: 'Lien Google Maps',
    instagramUrl: 'Lien Instagram',
    facebookUrl: 'Lien Facebook',
    youtubeUrl: 'Lien YouTube',
    optionalHttps: 'Optionnel — laisser vide ou utiliser https://',
    langEn: 'Anglais',
    langFr: 'Français',
    langAr: 'Arabe',
    previewTitle: 'Aperçu avant enregistrement',
    previewNote: 'Les valeurs modifiées sont surlignées ci-dessous (ancien → nouveau).',
    noChangesPreview: 'Aucune modification par rapport à la dernière sauvegarde.',
    registrationFeeLabel: 'Frais d’inscription',
    lastSavedPrefix: 'Dernière sauvegarde',
    neverSaved: 'Pas encore enregistré',
    unsavedBadge: 'Modifications non enregistrées',
    save: 'Enregistrer',
    saving: 'Enregistrement…',
    savedBtn: 'Enregistré ✓',
    undo: 'Annuler la dernière modif',
    undoing: 'Restauration…',
    noHistory: 'Aucune version précédente.',
    hints: {
      closedDay: 'Cocher « fermé » supprime les créneaux de ce groupe pour ce jour.',
      registrationFee: 'Frais uniques en dinars algériens (DA) lors de l’inscription.',
      studentPrice: 'Doit être positif et inférieur ou égal au tarif standard.',
      phoneHref: 'Utilisez tel: suivi de l’indicatif et des chiffres (ex. tel:+213559383787).',
      httpsOptional: 'Laissez vide pour masquer, ou collez un lien https:// complet.',
      translatable: 'Remplissez les 3 langues pour l’affichage EN, FR et AR.'
    },
    validation: {
      fixErrorsBeforeSave: 'Corrigez les champs signalés avant d’enregistrer.',
      missingTime: 'Saisissez une heure de début et de fin.',
      endBeforeStart: 'L’heure de fin doit être après l’heure de début.',
      overlap: 'Ce créneau chevauche un autre créneau du même jour.',
      invalidSessions: 'Saisissez un nombre entier entre 1 et 100.',
      invalidPrice: 'Saisissez un prix entier positif supérieur à 0.',
      invalidPriceMax: 'Le prix doit être inférieur ou égal à 100 000 DA.',
      studentHigher: 'Le tarif étudiant ne peut pas dépasser le tarif standard.',
      invalidFee: 'Les frais d’inscription doivent être un nombre entier (0 ou plus).',
      invalidFeeMax: 'Les frais d’inscription doivent être inférieurs ou égaux à 100 000 DA.',
      requiredField: 'Ce champ est obligatoire.',
      maxLength: 'Maximum {max} caractères.',
      controlChars: 'Caractères de contrôle interdits.',
      invalidPhoneDisplay: 'Numéro de téléphone invalide (chiffres, espaces, +, -, ou parenthèses).',
      invalidPhoneHref: 'Utilisez tel: suivi de 6 à 20 chiffres (ex. tel:+213559383787).',
      invalidHttpsUrl: 'Doit être une URL https:// valide (avec nom de domaine).'
    },
    toasts: {
      saving: 'Enregistrement en cours…',
      saved: 'Modifications enregistrées. Le site public peut prendre environ 10 seconds pour se mettre à jour.',
      failed: 'Impossible d’enregistrer. Vérifiez votre connexion et réessayez.',
      undone: 'Version précédente restaurée. Le site public peut prendre environ 10 seconds pour se mettre à jour.',
      sessionExpired: 'Votre session a expiré. Reconnectez-vous pour continuer.',
      offline: 'Vous êtes hors ligne. Reconnectez-vous pour enregistrer ou annuler.',
      loadedFallback: 'API inaccessible — valeurs par défaut chargées.'
    },
    errors: {
      invalidCredentials: 'E-mail ou mot de passe incorrect. Veuillez réessayer.',
      tooManyAttempts: 'Trop de tentatives. Veuillez patienter quelques minutes et réessayer.',
      invalidMfaCode: 'Ce code n’a pas fonctionné. Vérifiez votre application d’authentification et réessayez.',
      mfaSetupFailed: 'Impossible de démarrer la double authentification. Veuillez réessayer.',
      accessDenied: 'Vous n’avez pas l’autorisation d’effectuer cette action.',
      unexpected: 'Une erreur est survenue. Veuillez réessayer dans un instant.'
    },
    confirmations: {
      removeSlotTitle: 'Supprimer ce créneau ?',
      removeSlotBody: 'Ce créneau sera retiré de votre brouillon.',
      removePlanTitle: 'Supprimer cette formule ?',
      removePlanBody: 'Cette formule sera retirée du brouillon. Elle restera en ligne tant que vous n’enregistrez pas.',
      undoTitle: 'Annuler la dernière modification enregistrée ?',
      undoBody: 'La version précédente sera restaurée et remplacera le contenu actuel en ligne.',
      leaveTitle: 'Quitter sans enregistrer ?',
      leaveBody: 'Vous avez des modifications non enregistrées qui seront perdues.',
      logoutTitle: 'Se déconnecter sans enregistrer ?',
      logoutBody: 'Vous avez des modifications non enregistrées qui seront perdues.'
    },
    tour: {
      stepOf: 'Étape {current} sur {total}',
      steps: [
        {
          target: 'hours',
          title: 'Horaires',
          body: 'Modifiez les créneaux Hommes et Femmes pour chaque jour, ou indiquez une fermeture.'
        },
        {
          target: 'plans',
          title: 'Formules & Tarifs',
          body: 'Ajustez le nombre de séances, les tarifs standard/étudiant et les frais d’inscription.'
        },
        {
          target: 'info',
          title: 'Infos Salle',
          body: 'Mettez à jour l’adresse, le repère (EN/FR/AR), le téléphone, WhatsApp et les réseaux.'
        },
        {
          target: 'preview',
          title: 'Aperçu',
          body: 'Vérifiez chaque changement (ancien → nouveau) avant publication.'
        },
        {
          target: 'save',
          title: 'Enregistrer',
          body: 'Publiez vos changements. Le site se met à jour en environ 10 seconds.'
        },
        {
          target: 'undo',
          title: 'Annuler',
          body: 'En cas d’erreur, restaurez la version précédente en un clic.'
        }
      ]
    },
    help: {
      title: 'Aide du tableau de bord',
      replayTour: 'Relancer le guide rapide',
      items: [
        {
          q: 'Comment modifier un tarif ?',
          a: 'Ouvrez l’onglet Tarifs, modifiez le tarif Standard, Étudiant ou les frais d’inscription, vérifiez l’onglet Aperçu (ancien → nouveau) puis cliquez sur Enregistrer.'
        },
        {
          q: 'Comment modifier les horaires ?',
          a: 'Ouvrez l’onglet Horaires, modifiez les heures ou cochez Hommes/Femmes fermé. Les chevauchements ou heures inversées sont signalés sous la ligne.'
        },
        {
          q: 'Comment annuler une erreur ?',
          a: 'Avant d’enregistrer, rechargez la page. Après enregistrement, cliquez sur Annuler la dernière modif en bas de l’écran.'
        },
        {
          q: 'Que faire si je perds mon téléphone d’authentification ?',
          a: 'Votre développeur peut réinitialiser le facteur MFA dans Supabase Dashboard → Authentication → Users → votre compte → MFA factors → Remove, puis vous scannerez un nouveau QR code à la prochaine connexion.'
        }
      ]
    }
  },
  ar: {
    brand: 'ووريورز جيم',
    subtitle: 'لوحة تحكم المالك',
    backToSite: 'العودة إلى الموقع',
    configMissingTitle: 'لم يتم إعداد Supabase بعد',
    configMissingBody: 'أضف المتغيرين VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY ثم أعد تحميل الصفحة.',
    loginTitle: 'تسجيل دخول المالك',
    loginSub: 'سجّل الدخول بالبريد الإلكتروني وكلمة المرور. التحقق بخطوتين (TOTP) مطلوب لحفظ التعديلات.',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    signIn: 'تسجيل الدخول',
    signingIn: 'جارٍ الدخول…',
    forgotPassword: 'نسيت كلمة المرور؟',
    resetTitle: 'إعادة تعيين كلمة المرور',
    resetSub: 'أدخل بريد المالك الإلكتروني لاستلام رابط إعادة التعيين.',
    sendReset: 'إرسال الرابط',
    sendingReset: 'جارٍ الإرسال…',
    backToLogin: 'العودة لتسجيل الدخول',
    resetSent: 'إذا كان البريد موجودًا فقد تم إرسال رابط إعادة التعيين.',
    resetRateLimited: 'طلبات إعادة تعيين كثيرة جدًا. يرجى الانتظار بضع دقائق ثم المحاولة مجددًا.',
    languageAria: 'اللغة',
    dashboardNavAria: 'أقسام لوحة التحكم',
    quickTourAria: 'دليل سريع',
    loadingContent: 'جارٍ تحميل البيانات…',
    closedAllDay: 'مغلق طوال اليوم',
    planSingular: 'عرض',
    contactLinksTitle: 'الاتصال والروابط الاجتماعية',
    mfaEnrollTitle: 'إعداد التحقق بخطوتين (مطلوب)',
    mfaEnrollSub: 'امسح رمز QR بتطبيق Google Authenticator أو Authy ثم أدخل الرمز المكون من 6 أرقام.',
    mfaManualKey: 'مفتاح الإعداد اليدوي',
    mfaVerifyTitle: 'التحقق بخطوتين',
    mfaVerifySub: 'أدخل الرمز المكون من 6 أرقام من تطبيق المصادقة لفتح التعديل.',
    mfaCode: 'رمز من 6 أرقام',
    verifyCode: 'تحقق وافتح اللوحة',
    verifying: 'جارٍ التحقق…',
    enrollStart: 'إنشاء رمز QR',
    aal2Badge: '2FA مفعّل',
    logout: 'تسجيل الخروج',
    helpBtn: 'مساعدة',
    close: 'إغلاق',
    cancel: 'إلغاء',
    confirm: 'تأكيد',
    retry: 'إعادة المحاولة',
    skip: 'تخطي',
    next: 'التالي',
    back: 'السابق',
    done: 'إنهاء',
    tabs: {
      hours: 'الأوقات',
      plans: 'الأسعار',
      info: 'معلومات القاعة',
      preview: 'معاينة'
    },
    men: 'رجال',
    women: 'نساء',
    menClosed: 'مغلق للرجال في هذا اليوم',
    womenClosed: 'مغلق للنساء في هذا اليوم',
    closedLabel: 'مغلق',
    addSlot: '+ إضافة حصة',
    remove: 'حذف',
    removeSlotAria: 'حذف الحصة',
    start: 'من',
    end: 'إلى',
    type: 'الفئة',
    registrationFee: 'حقوق التسجيل',
    sessionsPerMonth: 'حصص / شهر',
    standardPrice: 'السعر العادي',
    studentPrice: 'سعر الطالب',
    bestValue: 'أفضل قيمة',
    studentSavings: 'توفير الطالب',
    studentPerSession: 'سعر الحصة للطالب',
    addPlan: '+ إضافة عرض',
    addressTitle: 'العنوان (بجميع اللغات)',
    landmarkTitle: 'معلم قريب (بجميع اللغات)',
    phoneDisplay: 'رقم الهاتف المعروض',
    phoneHref: 'رابط الاتصال',
    whatsappHref: 'رابط واتساب',
    mapsUrl: 'رابط خرائط Google',
    instagramUrl: 'رابط إنستغرام',
    facebookUrl: 'رابط فيسبوك',
    youtubeUrl: 'رابط يوتيوب',
    optionalHttps: 'اختياري — اتركه فارغًا أو استخدم https://',
    langEn: 'الإنجليزية',
    langFr: 'الفرنسية',
    langAr: 'العربية',
    previewTitle: 'معاينة قبل الحفظ',
    previewNote: 'التعديلات الجديدة مميزة أدناه (القديم ← الجديد).',
    noChangesPreview: 'لا توجد تعديلات مقارنة بآخر نسخة محفوظة.',
    registrationFeeLabel: 'حقوق التسجيل',
    lastSavedPrefix: 'آخر حفظ',
    neverSaved: 'لم يُحفظ بعد',
    unsavedBadge: 'تعديلات غير محفوظة',
    save: 'حفظ التغييرات',
    saving: 'جارٍ الحفظ…',
    savedBtn: 'تم الحفظ ✓',
    undo: 'التراجع عن آخر تعديل',
    undoing: 'جارٍ الاستعادة…',
    noHistory: 'لا توجد نسخة سابقة بعد.',
    hints: {
      closedDay: 'تحديد مغلق يحذف حصص هذه الفئة لهذا اليوم.',
      registrationFee: 'رسوم لمرة واحدة بالدينار الجزائري (DA) عند التسجيل.',
      studentPrice: 'يجب أن يكون رقمًا موجبًا وأقل من أو يساوي السعر العادي.',
      phoneHref: 'استخدم tel: متبوعًا برمز الدولة والأرقام فقط (مثال: tel:+213559383787).',
      httpsOptional: 'اتركه فارغًا للإخفاء أو أضف رابط https:// كاملًا.',
      translatable: 'املأ اللغات الثلاث لظهور النص الصحيح بالعربية والفرنسية والإنجليزية.'
    },
    validation: {
      fixErrorsBeforeSave: 'يرجى تصحيح الحقول المحددة قبل الحفظ.',
      missingTime: 'أدخل وقت البداية والنهاية معًا.',
      endBeforeStart: 'يجب أن يكون وقت النهاية بعد وقت البداية.',
      overlap: 'تتداخل هذه الحصة مع حصة أخرى في نفس اليوم.',
      invalidSessions: 'أدخل عددًا صحيحًا بين 1 و 100.',
      invalidPrice: 'أدخل سعرًا صحيحًا موجبًا أكبر من 0.',
      invalidPriceMax: 'يجب ألا يتجاوز السعر 100,000 دج.',
      studentHigher: 'لا يمكن أن يكون سعر الطالب أعلى من السعر العادي.',
      invalidFee: 'يجب أن تكون حقوق التسجيل عددًا صحيحًا (0 أو أكثر).',
      invalidFeeMax: 'يجب ألا تتجاوز حقوق التسجيل 100,000 دج.',
      requiredField: 'هذا الحقل مطلوب.',
      maxLength: 'الحد الأقصى {max} حرفًا.',
      controlChars: 'لا يُسمح بأحرف التحكم غير الصالحة.',
      invalidPhoneDisplay: 'أدخل رقم هاتف صالحًا (أرقام، مسافات، +، - أو أقواس).',
      invalidPhoneHref: 'استخدم tel: متبوعًا بـ 6 إلى 20 رقمًا (مثال: tel:+213559383787).',
      invalidHttpsUrl: 'يجب أن يكون رابط https:// صالحًا (يتضمن اسم نطاق).'
    },
    toasts: {
      saving: 'جارٍ حفظ التغييرات…',
      saved: 'تم حفظ التغييرات. قد يستغرق تحديث الموقع حوالي 10 ثوانٍ.',
      failed: 'تعذر حفظ التغييرات. تحقق من اتصالك وأعد المحاولة.',
      undone: 'تمت استعادة النسخة السابقة. قد يستغرق تحديث الموقع حوالي 10 ثوانٍ.',
      sessionExpired: 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجددًا.',
      offline: 'أنت غير متصل بالإنترنت. أعد الاتصال للحفظ أو التراجع.',
      loadedFallback: 'تعذر الوصول إلى الخادم — تم تحميل القيم الافتراضية.'
    },
    errors: {
      invalidCredentials: 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى المحاولة مجددًا.',
      tooManyAttempts: 'محاولات كثيرة جدًا. يرجى الانتظار بضع دقائق ثم المحاولة مجددًا.',
      invalidMfaCode: 'الرمز غير صحيح. تحقق من تطبيق المصادقة وأعد المحاولة.',
      mfaSetupFailed: 'تعذر بدء إعداد التحقق بخطوتين. يرجى المحاولة مجددًا.',
      accessDenied: 'ليس لديك صلاحية لتنفيذ هذا الإجراء.',
      unexpected: 'حدث خطأ ما. يرجى المحاولة مرة أخرى بعد قليل.'
    },
    confirmations: {
      removeSlotTitle: 'حذف هذه الحصة؟',
      removeSlotBody: 'سيتم حذف الحصة من المسودة.',
      removePlanTitle: 'حذف هذا العرض؟',
      removePlanBody: 'سيتم حذف العرض من المسودة ولن يتغير في الموقع إلا بعد الحفظ.',
      undoTitle: 'التراجع عن آخر تعديل محفوظ؟',
      undoBody: 'ستُستعاد النسخة السابقة وتُستبدل بها النسخة الحالية.',
      leaveTitle: 'تجاهل التعديلات غير المحفوظة؟',
      leaveBody: 'لديك تعديلات غير محفوظة وستُفقد عند المغادرة.',
      logoutTitle: 'تسجيل الخروج مع وجود تعديلات غير محفوظة؟',
      logoutBody: 'لديك تعديلات غير محفوظة وستُفقد عند الخروج.'
    },
    tour: {
      stepOf: 'الخطوة {current} من {total}',
      steps: [
        {
          target: 'hours',
          title: 'الأوقات',
          body: 'عدّل حصص الرجال والنساء لكل يوم أو حدّد إغلاقًا.'
        },
        {
          target: 'plans',
          title: 'الأسعار والعروض',
          body: 'حدّث عدد الحصص والسعر العادي وسعر الطالب وحقوق التسجيل.'
        },
        {
          target: 'info',
          title: 'معلومات القاعة',
          body: 'عدّل العنوان والمعلم القريب والهاتف وواتساب والروابط.'
        },
        {
          target: 'preview',
          title: 'معاينة',
          body: 'راجع كل تغيير (القديم ← الجديد) قبل النشر.'
        },
        {
          target: 'save',
          title: 'حفظ التغييرات',
          body: 'انشر تعديلاتك. يظهر التحديث في الموقع خلال حوالي 10 ثوانٍ.'
        },
        {
          target: 'undo',
          title: 'تراجع',
          body: 'هل أخطأت؟ استعد النسخة السابقة بضغطة واحدة.'
        }
      ]
    },
    help: {
      title: 'مساعدة لوحة التحكم',
      replayTour: 'إعادة عرض الدليل السريع',
      items: [
        {
          q: 'كيف أغيّر سعرًا؟',
          a: 'افتح تبويب الأسعار، عدّل السعر العادي أو سعر الطالب أو حقوق التسجيل، راجع تبويب معاينة ثم اضغط حفظ التغييرات.'
        },
        {
          q: 'كيف أغيّر أوقات العمل؟',
          a: 'افتح تبويب الأوقات، عدّل الأوقات أو حدّد إغلاق الرجال أو النساء. تظهر الأخطاء مباشرة أسفل الحقل.'
        },
        {
          q: 'كيف أتراجع عن خطأ؟',
          a: 'قبل الحفظ أعد تحميل الصفحة. بعد الحفظ اضغط التراجع عن آخر تعديل في الشريط السفلي.'
        },
        {
          q: 'ماذا أفعل إذا فقدت هاتف المصادقة؟',
          a: 'يمكن للمطور إزالة عامل MFA من Supabase Dashboard ← Authentication ← Users ← حساب المالك ← MFA factors، ثم ستمسح رمز QR جديدًا عند تسجيل الدخول.'
        }
      ]
    }
  }
}

import { DepartmentItem } from '../types';

export const INITIAL_DEPARTMENTS_DATA: DepartmentItem[] = [
  {
    id: 'age_dor',
    name: "ÂGE D’OR",
    description: "Département qui s’occupe des personnes du 3ème Âge de notre communauté, ceux ayant 60 ans et plus.",
    leaderName: "Responsable Âge d'Or",
    leaderTitle: "Responsable du Département Âge d'Or",
    leaderPhone: "+229 97 00 60 60",
    leaderEmail: "agedor@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop&q=80",
    memberCount: 38,
    iconName: "Heart",
    bannerColor: "#C59A27",
    activities: [
      "Visites fraternelles et communion des aînés de 60 ans et plus",
      "Séances d'édification spirituelle et prière des patriarches",
      "Accompagnement bienveillant et programmes santé bien-être"
    ],
    announcements: [
      "Rencontre mensuelle des aînés ce jeudi à 16h30 au temple",
      "Visite pastorale aux doyens de la communauté"
    ],
    membersList: [
      {
        id: 'dep-m-agedor-1',
        departmentId: 'age_dor',
        nom: "Doyen",
        prenom: "Barnabé",
        telephone: "+229 97 00 60 60",
        email: "agedor@vasesdhonneur.org",
        roleInDepartment: "Responsable Âge d'Or",
        dateAdhesion: "2021-01-15",
        competences: ["Sagesse spirituelle", "Accompagnement pastoral", "Prière d'intercession"],
        photoUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'amis_des_nouveaux',
    name: "AMI(E) DES NOUVEAUX",
    description: "Assure la réception des nouveaux, encadre les décisionnaires et les cibles, travaille à l’intégration des nouveaux en les orientant vers les tribus et les familles d’honneurs.",
    leaderName: "ORTHIA KPADE",
    leaderTitle: "Responsable Ami(e) des Nouveaux",
    leaderPhone: "+229 97 23 34 03",
    leaderEmail: "orthia.kpade@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 42,
    iconName: "UserCheck",
    bannerColor: "#0A3D36",
    activities: [
      "Accueil chaleureux et enregistrement des nouveaux venus à chaque culte",
      "Suivi personnalisé et appels téléphoniques des décisionnaires",
      "Orientation et intégration active dans les 12 Tribus et Familles d'Honneur",
      "Petit-déjeuner de bienvenue mensuel avec l'équipe pastorale"
    ],
    announcements: [
      "Formation des accueillants pour les nouveaux cultes du dimanche",
      "Session d'orientation des nouveaux convertis ce samedi"
    ],
    membersList: [
      {
        id: 'dep-m-nouveaux-1',
        departmentId: 'amis_des_nouveaux',
        nom: "KPADE",
        prenom: "Orthia",
        telephone: "+229 97 23 34 03",
        email: "orthia.kpade@vasesdhonneur.org",
        roleInDepartment: "Responsable Ami(e) des Nouveaux",
        dateAdhesion: "2020-03-10",
        competences: ["Intégration", "Relation d'aide", "Orientation fraternelle"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'amis_de_lassemblee',
    name: "AMIS DE L’ASSEMBLÉE",
    description: "Cette équipe aide à l’intégration des personnes qui fréquentent nouvellement l’église en leur fournissant les informations utiles.",
    leaderName: "Responsable Amis de l'Assemblée",
    leaderTitle: "Coordinateur des Amis de l'Assemblée",
    leaderPhone: "+229 95 00 12 12",
    leaderEmail: "amis.assemblee@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
    memberCount: 26,
    iconName: "Users",
    bannerColor: "#135E54",
    activities: [
      "Point d'information et kiosque d'accueil à la sortie des cultes",
      "Remise des livrets d'accueil, brochures et guides des activités",
      "Renseignements sur les cultes de semaine, baptêmes et écoles"
    ],
    announcements: [
      "Nouveaux dépliants d'information disponibles au stand d'accueil",
      "Permanence d'accueil assurée à la fin de chaque culte"
    ],
    membersList: [
      {
        id: 'dep-m-amis-1',
        departmentId: 'amis_de_lassemblee',
        nom: "Amis",
        prenom: "Équipe Accueil",
        telephone: "+229 95 00 12 12",
        roleInDepartment: "Coordinateur Amis de l'Assemblée",
        competences: ["Information", "Accueil", "Relation publique"],
        photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'bloom',
    name: "BLOOM (Adolescents 14-21 ans)",
    description: "Qui veut dire floraison, s’occupe de nos adolescents de 14 à 21 ans pour une meilleure prise en charge spirituelle et du développement de leur capacité.",
    leaderName: "DAVID MAMADOU",
    leaderTitle: "Responsable Département Bloom",
    leaderPhone: "+229 66 49 51 17",
    leaderEmail: "david.mamadou@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    memberCount: 75,
    iconName: "Sparkles",
    bannerColor: "#E5B22F",
    activities: [
      "Culte et réunions spéciales des adolescents chaque samedi après-midi",
      "Ateliers de développement personnel, talents, musique et prise de parole",
      "Mentorat chrétien pour la réussite scolaire et l'orientation académique",
      "Camps bibliques et activités récréatives saines"
    ],
    announcements: [
      "Grande rencontre Bloom ce samedi à 15h : Découvrir et faire fleurir ses dons",
      "Lancement du club de lecture et d'éloquence"
    ],
    membersList: [
      {
        id: 'dep-m-bloom-1',
        departmentId: 'bloom',
        nom: "MAMADOU",
        prenom: "David",
        telephone: "+229 66 49 51 17",
        email: "david.mamadou@vasesdhonneur.org",
        roleInDepartment: "Responsable Département Bloom",
        competences: ["Mentorat Jeunesse", "Leadership Ados", "Éveil des Talents"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'chantres',
    name: "COORDINATIONS DES CHANTRES",
    description: "Il existe plusieurs groupes de chantres au sein de l’Église : Adoration gestuelle, Worshipers family, Intimacy choir, Dsp, Sacerdoce royale ; ils conduisent le peuple dans l’intimité avec le père céleste par la louange et l’adoration.",
    leaderName: "A. ESTHER & A. BRADLEY",
    leaderTitle: "Coordinateurs des Chantres",
    leaderPhone: "+229 97 23 96 23 / +229 98 00 18 54",
    leaderEmail: "chantres@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=400&auto=format&fit=crop&q=80",
    memberCount: 88,
    iconName: "Music",
    bannerColor: "#C59A27",
    activities: [
      "Conduite prophétique de la louange et de l'adoration lors de tous les cultes",
      "Coordination des pôles : Adoration gestuelle, Worshipers family, Intimacy choir, Dsp, Sacerdoce royal",
      "Répétitions vocales et musicales hebdomadaires",
      "Veilles d'intimité, retraites de consécration et formation des solistes"
    ],
    announcements: [
      "Répétition générale des chantres ce vendredi à 18h30 précises",
      "Auditions ouvertes pour la chorale et musiciens le mois prochain"
    ],
    membersList: [
      {
        id: 'dep-m-chantres-1',
        departmentId: 'chantres',
        nom: "Esther",
        prenom: "A.",
        telephone: "+229 97 23 96 23",
        email: "esther.chantres@vasesdhonneur.org",
        roleInDepartment: "Coordinatrice des Chantres",
        competences: ["Direction Vocale", "Adoration Prophétique", "Harmonisation"],
        photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80"
      },
      {
        id: 'dep-m-chantres-2',
        departmentId: 'chantres',
        nom: "Bradley",
        prenom: "A.",
        telephone: "+229 98 00 18 54",
        email: "bradley.chantres@vasesdhonneur.org",
        roleInDepartment: "Coordinateur des Chantres",
        competences: ["Direction Musicale", "Orchestration", "Conduite de Louange"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'classe_de_bapteme',
    name: "CLASSE DE BAPTÊME",
    description: "Département chargé de l’organisation et de la formation pour le baptême.",
    leaderName: "CINTHIA DOUABELE",
    leaderTitle: "Responsable Classe de Baptême",
    leaderPhone: "+229 56 40 95 75",
    leaderEmail: "cinthia.douabele@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80",
    memberCount: 30,
    iconName: "Flame",
    bannerColor: "#0A3D36",
    activities: [
      "Enseignement des fondements doctrinaux du baptême d'eau par immersion",
      "Suivi spirituel individuel des candidats au baptême",
      "Organisation pratique et logistique des cérémonies de baptêmes",
      "Délivrance des certificats de baptême et intégration dans l'église"
    ],
    announcements: [
      "Prochaine session des cours de baptême : début le premier dimanche du mois",
      "Cérémonie de baptême par immersion programmée en fin de trimestre"
    ],
    membersList: [
      {
        id: 'dep-m-bapteme-1',
        departmentId: 'classe_de_bapteme',
        nom: "DOUABELE",
        prenom: "Cinthia",
        telephone: "+229 56 40 95 75",
        email: "cinthia.douabele@vasesdhonneur.org",
        roleInDepartment: "Responsable Classe de Baptême",
        competences: ["Enseignement biblique", "Formation doctrinale", "Encadrement"],
        photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'coeur_honneur',
    name: "CŒUR D’HONNEUR",
    description: "Ce service manifeste de la compassion en faveur des fidèles qui vivent des situations de difficultés, par des aides financières, scolaires, d’hébergement etc.",
    leaderName: "ESPOIR TOGBE",
    leaderTitle: "Responsable Cœur d’Honneur",
    leaderPhone: "+229 96 21 37 21",
    leaderEmail: "espoir.togbe@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80",
    memberCount: 52,
    iconName: "Heart",
    bannerColor: "#A31D24",
    activities: [
      "Instruction confidentielle des demandes d'aides fraternelles et d'urgence",
      "Octroi de soutiens scolaires, médicaux, alimentaires et hébergement temporaire",
      "Campagnes de mobilisation et collecte de secours pour les familles éprouvées",
      "Coordination étroite avec la diaconie et la chaire pastorale"
    ],
    announcements: [
      "Campagne spéciale de soutien pour la rentrée scolaire en cours",
      "Permanence diaconale d'écoute confidentielle chaque mardi et jeudi"
    ],
    membersList: [
      {
        id: 'dep-m-coeur-1',
        departmentId: 'coeur_honneur',
        nom: "TOGBE",
        prenom: "Espoir",
        telephone: "+229 96 21 37 21",
        email: "espoir.togbe@vasesdhonneur.org",
        roleInDepartment: "Responsable Cœur d’Honneur",
        competences: ["Diaconie", "Compassion", "Gestion sociale", "Aide d'urgence"],
        photoUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'communication',
    name: "COM (COMMUNICATION)",
    description: "La Communication est un département qui assure tout le volet communication dans l’église (diffusion, projection, montage, infographie, production et vente des enseignements etc.).",
    leaderName: "VICENTIA ADJOVI",
    leaderTitle: "Responsable de la Communication",
    leaderPhone: "+229 97 61 69 31",
    leaderEmail: "vicentia.adjovi@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
    memberCount: 48,
    iconName: "Camera",
    bannerColor: "#0A3D36",
    activities: [
      "Projection des chants, versets bibliques et annonces lors des cultes",
      "Création infographique et conception des visuels officiels",
      "Montage vidéo, spots promotionnels et résumés des messages",
      "Production, duplication et diffusion des enseignements pastoraux"
    ],
    announcements: [
      "Régie de projection : répétition technique samedi à 17h",
      "Nouvelle collection des enseignements du Pasteur disponible au stand"
    ],
    membersList: [
      {
        id: 'dep-m-com-1',
        departmentId: 'communication',
        nom: "ADJOVI",
        prenom: "Vicentia",
        telephone: "+229 97 61 69 31",
        email: "vicentia.adjovi@vasesdhonneur.org",
        roleInDepartment: "Responsable de la Communication",
        competences: ["Direction Artistique", "Gestion Médias", "Communication Institutionnelle"],
        photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'couples_honneur',
    name: "COUPLES D’HONNEUR",
    description: "Ce service est chargé d’entretenir les couples mariés par la formation des programmes spéciaux en vue d’un épanouissement conjugal.",
    leaderName: "ORNELLA ADJAHO",
    leaderTitle: "Responsable Couples d’Honneur",
    leaderPhone: "+229 62 91 55 37",
    leaderEmail: "ornella.adjaho@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 65,
    iconName: "Heart",
    bannerColor: "#C59A27",
    activities: [
      "Dîners gala annuels des couples et soirées romantiques chrétiennes",
      "Séminaires sur la communication conjugale, les finances et l'intimité",
      "Accompagnement et médiation fraternelle des foyers en difficulté",
      "Week-ends de ressourcement spirituel pour les conjoints"
    ],
    announcements: [
      "Grand dîner des Couples d'Honneur : réservations ouvertes",
      "Atelier mensuel d'édification des couples le 3ème samedi du mois"
    ],
    membersList: [
      {
        id: 'dep-m-couples-1',
        departmentId: 'couples_honneur',
        nom: "ADJAHO",
        prenom: "Ornella",
        telephone: "+229 62 91 55 37",
        email: "ornella.adjaho@vasesdhonneur.org",
        roleInDepartment: "Responsable Couples d’Honneur",
        competences: ["Accompagnement conjugal", "Conseil de foyer", "Événementiel"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'decoration',
    name: "DÉCORATION",
    description: "Ce Département est chargé de rendre agréable à voir tout espace d’activités de l’église (culte, programmes spéciaux, etc.).",
    leaderName: "Responsable Décoration",
    leaderTitle: "Responsable Département Décoration",
    leaderPhone: "+229 97 10 20 30",
    leaderEmail: "decoration@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80",
    memberCount: 34,
    iconName: "Sparkles",
    bannerColor: "#E5B22F",
    activities: [
      "Décoration florale, aménagement et embellissement de l'estrade et de la chaire",
      "Mise en place de décors thématiques lors des conventions, mariages et fêtes chrétiennes",
      "Harmonisation des couleurs liturgiques et esthétique du sanctuaire"
    ],
    announcements: [
      "Mise en place du décor spécial pour la prochaine convention",
      "Atelier d'art floral chrétien pour les nouveaux serviteurs"
    ],
    membersList: [
      {
        id: 'dep-m-deco-1',
        departmentId: 'decoration',
        nom: "Décoratrice",
        prenom: "Équipe Sanctuaires",
        telephone: "+229 97 10 20 30",
        roleInDepartment: "Responsable Décoration",
        competences: ["Design d'espace", "Art floral", "Esthétique scénique"],
        photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'daf',
    name: "DIRECTION ADMINISTRATIVE ET FINANCIÈRE (DAF)",
    description: "Ce Département est chargé de gérer l’administration ainsi que les finances de l’église.",
    leaderName: "Directeur Administratif & Financier",
    leaderTitle: "Directeur DAF",
    leaderPhone: "+229 97 01 02 03",
    leaderEmail: "daf@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
    memberCount: 22,
    iconName: "Shield",
    bannerColor: "#062722",
    activities: [
      "Gestion comptable, budgétaire et suivi rigoureux de la trésorerie ecclésiale",
      "Comptage sécurisé des dîmes, offrandes et dons avec procès-verbaux",
      "Gestion des contrats, ressources matérielles, inventaires et paie du personnel",
      "Reporting financier trimestriel soumis à la Chaire Pastorale"
    ],
    announcements: [
      "Bilan financier semestriel finalisé pour transmission au Pasteur",
      "Audit interne de conformité administrative en cours"
    ],
    membersList: [
      {
        id: 'dep-m-daf-1',
        departmentId: 'daf',
        nom: "Direction",
        prenom: "D.A.F.",
        telephone: "+229 97 01 02 03",
        roleInDepartment: "Directeur Administratif & Financier",
        competences: ["Comptabilité", "Audit", "Gouvernance financière", "Gestion de projets"],
        photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'digital',
    name: "DIGITAL",
    description: "Ce Département assure la diffusion sur internet des cultes et programmes en ligne et en live.",
    leaderName: "KALVIN KOUKPONOU",
    leaderTitle: "Responsable Département Digital",
    leaderPhone: "+229 65 86 52 13",
    leaderEmail: "kalvin.koukponou@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    memberCount: 36,
    iconName: "Camera",
    bannerColor: "#12584E",
    activities: [
      "Retransmission live HD sur YouTube, Facebook, TikTok et site web officiel",
      "Gestion de la plateforme Vases Connect et des interactions en ligne",
      "Modération des commentaires et requêtes de prière des internautes",
      "Optimisation du référencement et des plateformes de streaming"
    ],
    announcements: [
      "Nouveau serveur de streaming haute disponibilité opérationnel",
      "Équipe de modération du chat en direct renforcée pour les cultes dominicaux"
    ],
    membersList: [
      {
        id: 'dep-m-digital-1',
        departmentId: 'digital',
        nom: "KOUKPONOU",
        prenom: "Kalvin",
        telephone: "+229 65 86 52 13",
        email: "kalvin.koukponou@vasesdhonneur.org",
        roleInDepartment: "Responsable Département Digital",
        competences: ["Streaming Live", "Régie Numérique", "Gestion Web", "Cloud & Réseaux"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'eleeo',
    name: "E.L.E.E.O (Entrepreneuriat & Emploi)",
    description: "Ce Département vise à favoriser l’entrepreneuriat au sein des fidèles par la formation, l’élaboration des projets et la création d’emploi.",
    leaderName: "Responsable E.L.E.E.O",
    leaderTitle: "Coordinateur E.L.E.E.O",
    leaderPhone: "+229 96 10 20 30",
    leaderEmail: "eleeo@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80",
    memberCount: 44,
    iconName: "Award",
    bannerColor: "#C59A27",
    activities: [
      "Formations pratiques en création d'entreprise, business plan et levée de fonds",
      "Incubateur d'affaires chrétien et coaching de porteurs de projets",
      "Bourse de l'emploi communautaire et insertion professionnelle des jeunes",
      "Salons et foires d'exposition des produits des fidèles"
    ],
    announcements: [
      "Masterclass : Réussir son projet d'entreprise avec les principes du Royaume",
      "Publication de nouvelles offres d'emploi sur la marketplace de l'église"
    ],
    membersList: [
      {
        id: 'dep-m-eleeo-1',
        departmentId: 'eleeo',
        nom: "Coordinateur",
        prenom: "E.L.E.E.O",
        telephone: "+229 96 10 20 30",
        roleInDepartment: "Coordinateur E.L.E.E.O",
        competences: ["Entrepreneuriat", "Montage de projets", "Coaching business"],
        photoUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'ecole_academie_honneur',
    name: "ÉCOLE ACADÉMIE D’HONNEUR",
    description: "C’est l'école de formation des disciples au travers des cours de bases doctrinaux, elle vise à former les fidèles de l’Église à une meilleure connaissance des écritures afin d’être des disciples accomplis et équipés.",
    leaderName: "THIBAULT AHOHUENDO",
    leaderTitle: "Directeur Académie d’Honneur",
    leaderPhone: "+229 97 82 14 87",
    leaderEmail: "thibault.ahohuendo@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
    memberCount: 58,
    iconName: "Award",
    bannerColor: "#0A3D36",
    activities: [
      "Cursus structuré de formation des disciples (Niveaux Fondement, Croissance, Maturité)",
      "Enseignements doctrinaux solides basés sur les Écritures",
      "Examens périodiques et remise solennelle des diplômes de disciples",
      "Édition des manuels de cours et guides d'étude biblique"
    ],
    announcements: [
      "Inscriptions ouvertes pour la nouvelle session de l'Académie d'Honneur",
      "Cérémonie de remise des parchemins aux lauréats le mois prochain"
    ],
    membersList: [
      {
        id: 'dep-m-academie-1',
        departmentId: 'ecole_academie_honneur',
        nom: "AHOHUENDO",
        prenom: "Thibault",
        telephone: "+229 97 82 14 87",
        email: "thibault.ahohuendo@vasesdhonneur.org",
        roleInDepartment: "Directeur Académie d’Honneur",
        competences: ["Théologie", "Formation de disciples", "Pédagogie doctrinale"],
        photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'ecole_porteur_de_vie',
    name: "ÉCOLE PORTEUR DE VIE",
    description: "C’est une école de formation qui vise à transformer le caractère en vue de porter la vie de Dieu aux nations, pour tous ceux qui le souhaitent, mais surtout ceux qui ont reçu l’appel au ministère.",
    leaderName: "AP DONA SAGBOHAN",
    leaderTitle: "Directeur École Porteur de Vie",
    leaderPhone: "+229 97 14 72 78",
    leaderEmail: "dona.sagbohan@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop&q=80",
    memberCount: 40,
    iconName: "Flame",
    bannerColor: "#A31D24",
    activities: [
      "Formation intensive au brisement, à la transformation du caractère et à l'obéissance",
      "Équipement des ouvriers apostoliques, missionnaires et ministères ordonnés",
      "Retraites prophétiques en montagne et jeûnes de consécration",
      "Stages pratiques d'évangélisation et d'implantation d'églises"
    ],
    announcements: [
      "Rentrée solennelle de la promotion École Porteur de Vie ce trimestre",
      "Retraite spirituelle bloquée de 3 jours pour les étudiants inscrits"
    ],
    membersList: [
      {
        id: 'dep-m-porteur-1',
        departmentId: 'ecole_porteur_de_vie',
        nom: "SAGBOHAN",
        prenom: "Dona",
        telephone: "+229 97 14 72 78",
        email: "dona.sagbohan@vasesdhonneur.org",
        roleInDepartment: "Directeur École Porteur de Vie",
        competences: ["Ministère Apostolique", "Formation ministérielle", "Transformation du caractère"],
        photoUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'eden1_single',
    name: "EDEN1-SINGLE (Célibataires)",
    description: "Ce service s’occupe de la formation spirituelle de ceux qui sont seuls (single) et qui désirent se marier ainsi que ceux qui sont en cheminement (pas encore fiancés) pour le mariage.",
    leaderName: "Responsable Eden 1",
    leaderTitle: "Responsable Eden 1 (Célibataires)",
    leaderPhone: "+229 96 00 11 22",
    leaderEmail: "eden1@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
    memberCount: 72,
    iconName: "Heart",
    bannerColor: "#E5B22F",
    activities: [
      "Enseignements sur la sainteté, la préparation au mariage et le choix du conjoint",
      "Ateliers sur la maturité émotionnelle, l'autonomie et la vision de vie",
      "Agapes fraternelles et activités d'échange saines entre célibataires chrétiens",
      "Accompagnement confidentiel pour la clarté du cheminement sentimental"
    ],
    announcements: [
      "Séminaire Eden 1 : Préparer son cœur et bâtir sa vie avant le mariage",
      "Soirée fraternelle d'échanges et témoignages samedi prochain"
    ],
    membersList: [
      {
        id: 'dep-m-eden1-1',
        departmentId: 'eden1_single',
        nom: "Responsable",
        prenom: "Eden 1",
        telephone: "+229 96 00 11 22",
        roleInDepartment: "Responsable Eden 1 (Célibataires)",
        competences: ["Relation d'aide", "Préparation au mariage", "Conseil chrétien"],
        photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'eden2_fiances',
    name: "EDEN2-FIANCÉS",
    description: "Ce service s’occupe de la formation spirituelle des fiancés en vue de la préparation de leur mariage.",
    leaderName: "Responsable Eden 2",
    leaderTitle: "Responsable Eden 2 (Fiancés)",
    leaderPhone: "+229 97 00 22 33",
    leaderEmail: "eden2@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80",
    memberCount: 35,
    iconName: "Heart",
    bannerColor: "#C59A27",
    activities: [
      "Entretiens pré-matrimoniaux obligatoires avec un couple pastoral",
      "Modules sur la gestion du budget familial, la belle-famille et la sexualité sainte",
      "Planification sereine des étapes des cérémonies coutumières, civiles et religieuses",
      "Prière de couverture et délivrance pour les futurs mariés"
    ],
    announcements: [
      "Prochaine cohorte des cours prénuptiaux : inscriptions ouvertes",
      "Rencontre des couples de fiancés ce dimanche après le 2ème culte"
    ],
    membersList: [
      {
        id: 'dep-m-eden2-1',
        departmentId: 'eden2_fiances',
        nom: "Responsable",
        prenom: "Eden 2",
        telephone: "+229 97 00 22 33",
        roleInDepartment: "Responsable Eden 2 (Fiancés)",
        competences: ["Accompagnement prénuptial", "Conseil conjugal", "Préparation mariage"],
        photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'enfants_honneur',
    name: "ENFANTS D’HONNEUR (École du Dimanche)",
    description: "C’est un ministère, communément appelé école du dimanche, il s'occupe de l’éducation spirituelle des enfants de 3 à 14 ans.",
    leaderName: "MONIQUE KPAHOUN",
    leaderTitle: "Responsable Enfants d’Honneur",
    leaderPhone: "+229 96 74 55 51",
    leaderEmail: "monique.kpahoun@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 110,
    iconName: "Sparkles",
    bannerColor: "#E5B22F",
    activities: [
      "Classes d'édification biblique par tranche d'âge : Poussins (3-6 ans), Cadets (7-10 ans), Juniors (11-14 ans)",
      "Mémorisation des versets, sketches bibliques, louange et adoration pour enfants",
      "Événements festifs, kermesses chrétiennes et Noël des enfants",
      "Formation continue et consécration des moniteurs et monitrices"
    ],
    announcements: [
      "Programme spécial des Enfants d'Honneur pour ce dimanche de culte",
      "Réunion pédagogique des moniteurs samedi à 10h"
    ],
    membersList: [
      {
        id: 'dep-m-enfants-1',
        departmentId: 'enfants_honneur',
        nom: "KPAHOUN",
        prenom: "Monique",
        telephone: "+229 96 74 55 51",
        email: "monique.kpahoun@vasesdhonneur.org",
        roleInDepartment: "Responsable Enfants d’Honneur",
        competences: ["Pédagogie enfantine", "Éveil spirituel", "Organisation d'activités"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'evangelisation',
    name: "ÉVANGÉLISATION",
    description: "Gagne les âmes à Christ par l’organisation de croisades et programmes d’évangélisation en vue d’accroître le nombre de disciples dans l’Église.",
    leaderName: "Responsable Évangélisation",
    leaderTitle: "Responsable Département Évangélisation",
    leaderPhone: "+229 97 33 44 55",
    leaderEmail: "evangelisation@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    memberCount: 60,
    iconName: "Flame",
    bannerColor: "#A31D24",
    activities: [
      "Sorties d'évangélisation de rue, marchés, universités et carrefours de la ville",
      "Organisation des grandes croisades de salut et campagnes de moisson",
      "Distribution de traités d'évangélisation et bibles aux nouveaux convertis",
      "Formation pratique des fidèles au témoignage personnel et gain des âmes"
    ],
    announcements: [
      "Grande sortie d'évangélisation programmée ce samedi à 15h30",
      "Mobilisation pour la prochaine campagne de salut dans les quartiers"
    ],
    membersList: [
      {
        id: 'dep-m-evang-1',
        departmentId: 'evangelisation',
        nom: "Évangéliste",
        prenom: "Responsable",
        telephone: "+229 97 33 44 55",
        roleInDepartment: "Responsable Évangélisation",
        competences: ["Gain des âmes", "Croisades", "Stratégie missionnaire"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'familles_honneur',
    name: "FAMILLES D’HONNEUR",
    description: "Les familles d’honneur sont des cellules de quartier où se retrouvent chaque jeudi à partir de 19h00 les fidèles résidents pour : s’édifier spirituellement et impacter le quartier par des actions d’évangélisation et de compassion.",
    leaderName: "AP DELPHINE AHOHUENDO",
    leaderTitle: "Superviseure des Familles d’Honneur",
    leaderPhone: "+229 61 13 72 80",
    leaderEmail: "delphine.ahohuendo@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80",
    memberCount: 140,
    iconName: "Users",
    bannerColor: "#0A3D36",
    activities: [
      "Réunions de maison chaque jeudi de 19h à 20h30 dans tous les quartiers",
      "Partage fraternel de la Parole, prière fervente et communion étroite",
      "Actions concrètes de compassion et d'évangélisation de proximité",
      "Remontée hebdomadaire des rapports de cellules au bureau pastoral"
    ],
    announcements: [
      "Rendez-vous dans vos Familles d'Honneur respectives ce jeudi à 19h",
      "Ouverture de 3 nouvelles cellules de maison dans les zones récentes"
    ],
    membersList: [
      {
        id: 'dep-m-familles-1',
        departmentId: 'familles_honneur',
        nom: "AHOHUENDO",
        prenom: "Delphine",
        telephone: "+229 61 13 72 80",
        email: "delphine.ahohuendo@vasesdhonneur.org",
        roleInDepartment: "Superviseure des Familles d’Honneur",
        competences: ["Implantation de cellules", "Pastoral de proximité", "Mobilisation communautaire"],
        photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'gestion_des_cultes',
    name: "GESTION DES CULTES",
    description: "Ce département reçoit délégation d'autorité du pasteur principal pour organiser le culte et les programmes spéciaux. Il s’occupe du bon déroulé des cultes et des programmes spéciaux par la coordination des différents départements et services concernés acteurs du culte.",
    leaderName: "Responsable Gestion des Cultes",
    leaderTitle: "Directeur de la Gestion des Cultes",
    leaderPhone: "+229 97 00 77 88",
    leaderEmail: "gestion.cultes@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80",
    memberCount: 30,
    iconName: "Calendar",
    bannerColor: "#0A3D36",
    activities: [
      "Élaboration et contrôle rigoureux du conducteur de chaque culte (7h30 et 10h30)",
      "Synchronisation entre la chaire, les chantres, la régie, les portiers et la sainte cène",
      "Gestion stricte du timing liturgique et respect des orientations du Pasteur Principal",
      "Débriefing post-culte et amélioration continue de la qualité du service divin"
    ],
    announcements: [
      "Conducteur du culte dominical validé et transmis à tous les chefs d'équipes",
      "Briefing des acteurs du culte ce dimanche à 06h45 précises"
    ],
    membersList: [
      {
        id: 'dep-m-cultes-1',
        departmentId: 'gestion_des_cultes',
        nom: "Coordinateur",
        prenom: "Cultes",
        telephone: "+229 97 00 77 88",
        roleInDepartment: "Directeur de la Gestion des Cultes",
        competences: ["Liturgie chrétienne", "Coordination événementielle", "Gestion du temps"],
        photoUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'intercession',
    name: "INTERCESSION (Prière 24)",
    description: "Ce Département est chargé d’aider les fidèles à avoir une vie de prière, et les former à la prière d’intercession (Prière 24).",
    leaderName: "AMOS TODJINOU",
    leaderTitle: "Responsable de l'Intercession",
    leaderPhone: "+229 54 61 61 98",
    leaderEmail: "amos.todjinou@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    memberCount: 65,
    iconName: "Flame",
    bannerColor: "#A31D24",
    activities: [
      "Relais permanent de prière 24h/24 en faveur de l'Église, des nations et des familles",
      "Veilles de prière nocturnes et combats spirituels stratégiques",
      "Traitement par la prière des requêtes déposées dans l'urne pastorale",
      "École de prière et formation des sentinelles d'intercession"
    ],
    announcements: [
      "Veille générale de prière et d'intercession ce vendredi à 23h",
      "Inscription pour les créneaux de garde de la Prière 24"
    ],
    membersList: [
      {
        id: 'dep-m-inter-1',
        departmentId: 'intercession',
        nom: "TODJINOU",
        prenom: "Amos",
        telephone: "+229 54 61 61 98",
        email: "amos.todjinou@vasesdhonneur.org",
        roleInDepartment: "Responsable de l'Intercession",
        competences: ["Intercession prophétique", "Prière 24", "Veilles nocturnes", "Combat spirituel"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'interpretariat',
    name: "INTERPRÉTARIAT",
    description: "Cette équipe est chargée de la traduction des textes et de l’interprétariat des enseignements en anglais pour l’instant lors des cultes et programmes de l’église.",
    leaderName: "JUDITH LOKOSSOU",
    leaderTitle: "Responsable Interprétariat",
    leaderPhone: "+229 67 44 40 22",
    leaderEmail: "judith.lokossou@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 20,
    iconName: "MessageCircle",
    bannerColor: "#12584E",
    activities: [
      "Interprétation simultanée français-anglais lors de tous les cultes et conventions",
      "Traduction des supports écrits, brochures, résumés et publications",
      "Accueil et assistance linguistique aux délégations étrangères",
      "Perfectionnement linguistique et terminologie théologique bilingue"
    ],
    announcements: [
      "Casques de traduction simultanée disponibles à l'accueil pour les anglophones",
      "Séance d'entraînement technique en cabine d'interprétation ce samedi"
    ],
    membersList: [
      {
        id: 'dep-m-interp-1',
        departmentId: 'interpretariat',
        nom: "LOKOSSOU",
        prenom: "Judith",
        telephone: "+229 67 44 40 22",
        email: "judith.lokossou@vasesdhonneur.org",
        roleInDepartment: "Responsable Interprétariat",
        competences: ["Interprétation simultanée", "Traduction anglaise", "Terminologie chrétienne"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'kanegnon',
    name: "KANEGNON (Département des Hommes)",
    description: "C’est le département pour des hommes de l’église. Il travaille à la formation et à l’encadrement des hommes d’exception pour une vie épanouie et d’impact.",
    leaderName: "CLÉMENT A.",
    leaderTitle: "Président des Hommes Kanegnon",
    leaderPhone: "+229 60 12 02 02",
    leaderEmail: "clement.kanegnon@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
    memberCount: 80,
    iconName: "Shield",
    bannerColor: "#0A3D36",
    activities: [
      "Petits-déjeuners d'hommes d'impact et séminaires de leadership masculin",
      "Enseignements sur le rôle de sacrificateur dans le foyer, travail et intégrité",
      "Partage d'expériences professionnelles, investissements et entraide fraternelle",
      "Sorties sportives, de cohésion et engagement social"
    ],
    announcements: [
      "Petit-déjeuner des Hommes Kanegnon ce samedi dès 07h30 au temple",
      "Lancement de la cellule de mentorat professionnel des jeunes pères"
    ],
    membersList: [
      {
        id: 'dep-m-kanegnon-1',
        departmentId: 'kanegnon',
        nom: "A.",
        prenom: "Clément",
        telephone: "+229 60 12 02 02",
        email: "clement.kanegnon@vasesdhonneur.org",
        roleInDepartment: "Président des Hommes Kanegnon",
        competences: ["Leadership masculin", "Mentorat", "Sacrifice & Intégrité"],
        photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'leamans',
    name: "LEAMANS (Département des Femmes)",
    description: "C’est le département pour toutes les femmes de l’église. Il travaille à la formation des femmes pour une vie épanouie, extraordinaire et d’impact.",
    leaderName: "Responsable Leamans",
    leaderTitle: "Présidente des Femmes Leamans",
    leaderPhone: "+229 97 50 60 70",
    leaderEmail: "leamans@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80",
    memberCount: 95,
    iconName: "Heart",
    bannerColor: "#C59A27",
    activities: [
      "Conventions et retraites des femmes vertueuses et d'impact",
      "Ateliers d'édification sur la foi, le foyer, l'éducation et l'entrepreneuriat féminin",
      "Cercles d'intercession des mères et épouses pour les familles et la nation",
      "Actions de bienfaisance et soutien aux veuves et orphelins"
    ],
    announcements: [
      "Grande convention annuelle Leamans : inscriptions ouvertes auprès du comité",
      "Chaîne de prière des femmes chaque mardi de 12h à 13h"
    ],
    membersList: [
      {
        id: 'dep-m-leamans-1',
        departmentId: 'leamans',
        nom: "Présidente",
        prenom: "Leamans",
        telephone: "+229 97 50 60 70",
        roleInDepartment: "Présidente des Femmes Leamans",
        competences: ["Leadership féminin", "Accompagnement des épouses", "Prière des mères"],
        photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'loge_et_soins_pastoraux',
    name: "LOGE ET SOINS PASTORAUX",
    description: "C’est le Département qui gère le salon de réception du pasteur (La loge) et s’occupe des soins (maquillage) du pasteur principal, des pasteurs et dirigeants programmés pour le service.",
    leaderName: "GLORIA SANDRINE TOFFA",
    leaderTitle: "Responsable Loge & Soins Pastoraux",
    leaderPhone: "+229 68 20 41 05",
    leaderEmail: "gloria.toffa@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 18,
    iconName: "Sparkles",
    bannerColor: "#C59A27",
    activities: [
      "Entretien soigné, confort et accueil dans la loge pastorale officielle",
      "Soins esthétiques, maquillage discret et apprêt des dirigeants avant la scène",
      "Service d'eau, rafraîchissements et collation pour les pasteurs et invités",
      "Discrétion absolue et maintien du calme nécessaire au recueillement pastoral"
    ],
    announcements: [
      "Planning de service à la loge pour les prochains cultes et conventions mis à jour",
      "Renouvellement des équipements d'accueil du salon pastoral"
    ],
    membersList: [
      {
        id: 'dep-m-loge-1',
        departmentId: 'loge_et_soins_pastoraux',
        nom: "TOFFA",
        prenom: "Gloria Sandrine",
        telephone: "+229 68 20 41 05",
        email: "gloria.toffa@vasesdhonneur.org",
        roleInDepartment: "Responsable Loge & Soins Pastoraux",
        competences: ["Accueil protocolaire", "Soins & Maquillage scénique", "Gestion de loge"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'medecine_honneur',
    name: "MÉDECINE D’HONNEUR",
    description: "Département regroupant des fidèles du corps médical, ce service fait une assistance médicale auprès des fidèles lors des cultes et programmes : il organise aussi des programmes en vue d’assurer la bonne santé physique des membres.",
    leaderName: "CALEB GBEGNIDE",
    leaderTitle: "Responsable Médecine d'Honneur",
    leaderPhone: "+229 67 20 57 89",
    leaderEmail: "caleb.gbegnide@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=400&auto=format&fit=crop&q=80",
    memberCount: 32,
    iconName: "Heart",
    bannerColor: "#A31D24",
    activities: [
      "Poste de secours et infirmerie opérationnels lors de tous les cultes et événements",
      "Prise en charge d'urgence des malaises et premiers secours médicalisés",
      "Campagnes paroissiales de dépistage gratuit (tension, glycémie, santé visuelle)",
      "Conférences et sensibilisations sur l'hygiène, la nutrition et la prévention médicale"
    ],
    announcements: [
      "Journée de dépistage et de consultation médicale gratuite programmée ce mois",
      "Équipe médicale de garde définie pour les deux cultes de dimanche"
    ],
    membersList: [
      {
        id: 'dep-m-med-1',
        departmentId: 'medecine_honneur',
        nom: "GBEGNIDE",
        prenom: "Caleb",
        telephone: "+229 67 20 57 89",
        email: "caleb.gbegnide@vasesdhonneur.org",
        roleInDepartment: "Responsable Médecine d'Honneur",
        competences: ["Médecine d'urgence", "Soins de santé", "Sensibilisation médicale"],
        photoUrl: "https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'message_de_vie',
    name: "MESSAGE DE VIE",
    description: "C’est le ministère chargé des missions d’évangélisation en Côte d'Ivoire et dans les nations.",
    leaderName: "YVES VIGINNAGNI",
    leaderTitle: "Responsable Message de Vie",
    leaderPhone: "+229 96 34 19 60",
    leaderEmail: "yves.viginnagni@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    memberCount: 45,
    iconName: "Compass",
    bannerColor: "#0A3D36",
    activities: [
      "Préparation et logistique des campagnes d'évangélisation de Message de Vie",
      "Coordination des missions d'impact régionales, nationales et internationales",
      "Mobilisation des partenaires et intercesseurs de la mission",
      "Suivi des âmes gagnées et consolidation des églises implantées"
    ],
    announcements: [
      "Préparatifs de la grande mission d'évangélisation internationale en cours",
      "Rapport des dernières croisades missionnaires disponible"
    ],
    membersList: [
      {
        id: 'dep-m-msg-1',
        departmentId: 'message_de_vie',
        nom: "VIGINNAGNI",
        prenom: "Yves",
        telephone: "+229 96 34 19 60",
        email: "yves.viginnagni@vasesdhonneur.org",
        roleInDepartment: "Responsable Message de Vie",
        competences: ["Missions internationales", "Organisation de croisades", "Logistique d'évangélisation"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'moyens_generaux',
    name: "MOYENS GÉNÉRAUX",
    description: "Ce Département est chargé de mettre en place (installer) tout le matériel de service lors des cultes et programmes de l’église, ils font de la manutention.",
    leaderName: "MAURICE DOHOU",
    leaderTitle: "Responsable Moyens Généraux",
    leaderPhone: "+229 66 94 66 84",
    leaderEmail: "maurice.dohou@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80",
    memberCount: 50,
    iconName: "Wrench",
    bannerColor: "#475569",
    activities: [
      "Mise en place, disposition et rangement des chaises, estrades et barrières",
      "Manutention, chargement, déchargement et installation du matériel lourd",
      "Maintenance générale des installations, plomberie, électricité et climatisation",
      "Gestion rigoureuse du magasin de stockage de l'église"
    ],
    announcements: [
      "Installation générale du temple prévue samedi dès 16h pour les cultes dominicaux",
      "Contrôle technique des groupes électrogènes et du matériel d'aération"
    ],
    membersList: [
      {
        id: 'dep-m-mg-1',
        departmentId: 'moyens_generaux',
        nom: "DOHOU",
        prenom: "Maurice",
        telephone: "+229 66 94 66 84",
        email: "maurice.dohou@vasesdhonneur.org",
        roleInDepartment: "Responsable Moyens Généraux",
        competences: ["Logistique", "Manutention", "Maintenance technique", "Gestion d'espace"],
        photoUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'mres',
    name: "MRES (Restauration Spirituelle & Délivrance)",
    description: "Le ministère pour la restauration spirituelle est chargé d’entretenir les fidèles dans la relation d’aide et de délivrance.",
    leaderName: "ASHTON ADJILE",
    leaderTitle: "Responsable MRES",
    leaderPhone: "+229 95 08 47 23",
    leaderEmail: "ashton.adjile@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
    memberCount: 38,
    iconName: "Flame",
    bannerColor: "#0A3D36",
    activities: [
      "Séances individuelles et confidentielles de relation d'aide spirituelle",
      "Cures d'âmes, délivrance des liens ancestraux et oppressions spirituelles",
      "Accompagnement post-délivrance pour l'enracinement dans la victoire en Christ",
      "Séminaires périodiques sur le brisement des malédictions et la guérison intérieure"
    ],
    announcements: [
      "Permanence d'écoute et de délivrance assurée chaque mercredi sur rendez-vous",
      "Séminaire intensif de délivrance et restauration spirituelle en fin de mois"
    ],
    membersList: [
      {
        id: 'dep-m-mres-1',
        departmentId: 'mres',
        nom: "ADJILE",
        prenom: "Ashton",
        telephone: "+229 95 08 47 23",
        email: "ashton.adjile@vasesdhonneur.org",
        roleInDepartment: "Responsable MRES",
        competences: ["Délivrance", "Relation d'aide", "Cure d'âme", "Guérison intérieure"],
        photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'ong_pour_sauver',
    name: "ONG POUR SAUVER",
    description: "Met en œuvre des actions à caractère social et humanitaire des églises Vases d’Honneur et du ministère Message de Vie.",
    leaderName: "Direction ONG Pour Sauver",
    leaderTitle: "Coordinateur ONG Pour Sauver",
    leaderPhone: "+229 97 00 88 99",
    leaderEmail: "ongpoursauver@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop&q=80",
    memberCount: 30,
    iconName: "Heart",
    bannerColor: "#A31D24",
    activities: [
      "Missions humanitaires, dons de vivres et vêtements aux populations vulnérables",
      "Prise en charge scolaire d'enfants démunis et appui aux centres d'accueil",
      "Interventions d'urgence lors de sinistres et catastrophes naturelles",
      "Partenariats avec les institutions philanthropiques et organisations d'aide"
    ],
    announcements: [
      "Collecte de kits scolaires et vivres pour les orphelinats partenaires",
      "Rapport d'activité humanitaire annuel disponible pour consultation"
    ],
    membersList: [
      {
        id: 'dep-m-ong-1',
        departmentId: 'ong_pour_sauver',
        nom: "Direction",
        prenom: "Pour Sauver",
        telephone: "+229 97 00 88 99",
        roleInDepartment: "Coordinateur ONG Pour Sauver",
        competences: ["Action humanitaire", "Gestion de projets sociaux", "Plaidoyer"],
        photoUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'plume_honneur',
    name: "PLUME D’HONNEUR",
    description: "C’est l’équipe qui s’occupe de la transcription des enseignements du pasteur Mohammed SANOGO, en vue de produire des ouvrages.",
    leaderName: "Responsable Plume d’Honneur",
    leaderTitle: "Responsable Plume d'Honneur",
    leaderPhone: "+229 96 11 22 33",
    leaderEmail: "plume@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 24,
    iconName: "FileText",
    bannerColor: "#C59A27",
    activities: [
      "Transcription audio fidèle et minutieuse de toutes les prédications pastorales",
      "Relecture, correction éditoriale, stylistique et théologique des manuscrits",
      "Préparation à l'édition des livres, manuels de prière et livrets de méditation",
      "Archivage numérique et indexation thématique des enseignements"
    ],
    announcements: [
      "Transcription achevée pour le prochain livre du Pasteur Mohammed Sanogo",
      "Recrutement de nouveaux rédacteurs et correcteurs bilingues"
    ],
    membersList: [
      {
        id: 'dep-m-plume-1',
        departmentId: 'plume_honneur',
        nom: "Édition",
        prenom: "Plume",
        telephone: "+229 96 11 22 33",
        roleInDepartment: "Responsable Plume d'Honneur",
        competences: ["Transcription", "Rédaction", "Édition littéraire", "Orthotypographie"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'portiers',
    name: "PORTIERS (Accueil, Sécurité & Protocole)",
    description: "Ce Département assure l’accueil, la sécurité et le protocole lors des différents cultes et programmes de l’église, effectue la mise en place ainsi que l’ordre dans l’Église.",
    leaderName: "NICOLE GBENOU",
    leaderTitle: "Responsable des Portiers & Protocole",
    leaderPhone: "+229 97 04 48 76",
    leaderEmail: "nicole.gbenou@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 85,
    iconName: "Shield",
    bannerColor: "#0A3D36",
    activities: [
      "Accueil bienveillant et placement ordonné des fidèles dans le sanctuaire",
      "Surveillance de la sécurité, filtrage des entrées et orientation sur le parking",
      "Gestion du protocole pastoral et escorte des ministères invités",
      "Maintien de la solennité, de la paix et de la discipline pendant le culte"
    ],
    announcements: [
      "Briefing de l'équipe des portiers chaque dimanche à 06h30 précises",
      "Tenue protocolaire officielle exigée pour la convention du mois"
    ],
    membersList: [
      {
        id: 'dep-m-portiers-1',
        departmentId: 'portiers',
        nom: "GBENOU",
        prenom: "Nicole",
        telephone: "+229 97 04 48 76",
        email: "nicole.gbenou@vasesdhonneur.org",
        roleInDepartment: "Responsable des Portiers & Protocole",
        competences: ["Protocole ecclésiastique", "Sécurité", "Accueil solennel", "Gestion des flux"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'ram',
    name: "R.A.M. (Réseau des Anciens Musulmans)",
    description: "Réseau des Anciens Musulmans. Ce service s’occupe de la prise en charge des anciens musulmans en vue d’une meilleure intégration au sein de la communauté.",
    leaderName: "MASMOUD DINE",
    leaderTitle: "Responsable R.A.M.",
    leaderPhone: "+229 61 63 57 06",
    leaderEmail: "masmoud.dine@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    memberCount: 35,
    iconName: "Users",
    bannerColor: "#0A3D36",
    activities: [
      "Accueil fraternel, sécurisation et intégration des nouveaux convertis issus de l'Islam",
      "Études bibliques adaptées répondant aux questions doctrinales spécifiques",
      "Soutien psychologique, fraternel et matériel en cas de rejet familial",
      "Cellules de prière et de communion fraternelle discrètes et sécurisées"
    ],
    announcements: [
      "Rencontre fraternelle d'édification du réseau R.A.M. ce samedi",
      "Cellule d'écoute et d'intégration permanente disponible"
    ],
    membersList: [
      {
        id: 'dep-m-ram-1',
        departmentId: 'ram',
        nom: "DINE",
        prenom: "Masmoud",
        telephone: "+229 61 63 57 06",
        email: "masmoud.dine@vasesdhonneur.org",
        roleInDepartment: "Responsable R.A.M.",
        competences: ["Dialogue & Intégration", "Témoignage chrétien", "Accompagnement fraternel"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'resho_121',
    name: "RESHO 121 (Réseau des Professionnels)",
    description: "Ce Département met en réseau tous les professionnels au sein des fidèles.",
    leaderName: "MABEL ADEKAMBI",
    leaderTitle: "Responsable RESHO 121",
    leaderPhone: "+229 94 95 75 65",
    leaderEmail: "mabel.adekambi@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 70,
    iconName: "Award",
    bannerColor: "#C59A27",
    activities: [
      "Rencontres de networking chrétien entre chefs d'entreprises, cadres et experts",
      "Conférences sur l'éthique professionnelle, l'influence chrétienne et l'excellence",
      "Mentorat professionnel pour les jeunes diplômés et accompagnement de carrière",
      "Annuaire d'affaires professionnel pour privilégier la collaboration entre fidèles"
    ],
    announcements: [
      "Afterwork Networking RESHO 121 ce vendredi à 19h",
      "Actualisation de l'annuaire des compétences professionnelles de l'assemblée"
    ],
    membersList: [
      {
        id: 'dep-m-resho-1',
        departmentId: 'resho_121',
        nom: "ADEKAMBI",
        prenom: "Mabel",
        telephone: "+229 94 95 75 65",
        email: "mabel.adekambi@vasesdhonneur.org",
        roleInDepartment: "Responsable RESHO 121",
        competences: ["Réseau professionnel", "Networking d'affaires", "Coaching de cadres"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'sainte_cene',
    name: "SAINTE CÈNE",
    description: "Le département qui s’occupe de la préparation et du service de la sainte cène lors de nos cultes.",
    leaderName: "SONIA AVAHOUIN",
    leaderTitle: "Responsable Sainte Cène",
    leaderPhone: "+229 95 42 50 18",
    leaderEmail: "sonia.avahouin@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80",
    memberCount: 30,
    iconName: "Flame",
    bannerColor: "#A31D24",
    activities: [
      "Préparation rigoureuse et hygiénique du pain sans levain et du vin de la communion",
      "Nettoyage, désinfection et disposition solennelle des calices et plateaux",
      "Distribution organisée et recueillie de la Sainte Cène lors des cultes de communion",
      "Rangement respectueux et gestion des stocks des éléments sacrés"
    ],
    announcements: [
      "Préparation de la grande Sainte Cène du premier dimanche du mois",
      "Réunion de consécration et de prière de l'équipe de service samedi à 15h"
    ],
    membersList: [
      {
        id: 'dep-m-cene-1',
        departmentId: 'sainte_cene',
        nom: "AVAHOUIN",
        prenom: "Sonia",
        telephone: "+229 95 42 50 18",
        email: "sonia.avahouin@vasesdhonneur.org",
        roleInDepartment: "Responsable Sainte Cène",
        competences: ["Service liturgique", "Hygiène & Préparation", "Gestion sacrée"],
        photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'smalah',
    name: "SMALAH (12 Portes d’Influence)",
    description: "Ce Département regroupe tous les corps d’activité dans une nation. Ce sont les 12 portes d’influences dans une nation.",
    leaderName: "Coordination Smalah",
    leaderTitle: "Coordinateur Smalah (Portes d'Influence)",
    leaderPhone: "+229 97 12 34 56",
    leaderEmail: "smalah@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    memberCount: 60,
    iconName: "Compass",
    bannerColor: "#12584E",
    activities: [
      "Cartographie et déploiement stratégique des fidèles dans les 12 Portes d'Influence",
      "Coordination des pôles : Gouvernance, Éducation, Économie, Médias, Arts, Famille...",
      "Formation à l'influence biblique et au leadership de transformation sociétale",
      "Organisation des assises d'impact national et sectoriel"
    ],
    announcements: [
      "Grand forum des 12 Portes d'Influence prévu le mois prochain",
      "Constitution des comités d'experts chrétiens par secteur d'activité"
    ],
    membersList: [
      {
        id: 'dep-m-smalah-1',
        departmentId: 'smalah',
        nom: "Coordination",
        prenom: "Smalah",
        telephone: "+229 97 12 34 56",
        roleInDepartment: "Coordinateur Smalah (Portes d'Influence)",
        competences: ["Stratégie d'impact", "12 Portes", "Transformation nationale"],
        photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'sonorisation',
    name: "SONORISATION",
    description: "Ce service s’occupe de la gestion du son lors des cultes et Programmes.",
    leaderName: "GIRES LEROYER",
    leaderTitle: "Responsable Sonorisation",
    leaderPhone: "+229 66 32 55 65",
    leaderEmail: "gires.leroyer@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80",
    memberCount: 28,
    iconName: "Music",
    bannerColor: "#062722",
    activities: [
      "Mixage sonore en façade (FOH) et retours de scène lors de tous les cultes",
      "Gestion, calibration et entretien des microphones sans fil, enceintes et tables numériques",
      "Égalisation acoustique du sanctuaire pour une clarté optimale de la prédication",
      "Enregistrement multipiste et sonorisation des programmes en plein air"
    ],
    announcements: [
      "Nouvelle console numérique de mixage installée en régie sonore",
      "Balance acoustique générale samedi à 17h avec le groupe des chantres"
    ],
    membersList: [
      {
        id: 'dep-m-sono-1',
        departmentId: 'sonorisation',
        nom: "LEROYER",
        prenom: "Gires",
        telephone: "+229 66 32 55 65",
        email: "gires.leroyer@vasesdhonneur.org",
        roleInDepartment: "Responsable Sonorisation",
        competences: ["Ingénierie du son", "Mixage numérique", "Acoustique de sanctuaire"],
        photoUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'torrent_amour',
    name: "TORRENT D’AMOUR",
    description: "Ce Département soutient par une présence physique toutes les personnes passant par des moments difficiles (Décès, accidents, perte d’emploi…).",
    leaderName: "Responsable Torrent d’Amour",
    leaderTitle: "Responsable Torrent d'Amour",
    leaderPhone: "+229 97 88 99 00",
    leaderEmail: "torrentdamour@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop&q=80",
    memberCount: 42,
    iconName: "Heart",
    bannerColor: "#A31D24",
    activities: [
      "Visites de compassion aux familles en deuil, hôpitaux et personnes accidentées",
      "Délégation de soutien physique et moral lors des veillées funèbres et obsèques",
      "Écoute fraternelle et consolation des personnes ayant perdu leur emploi",
      "Mobilisation de la communauté pour entourer chaleureusement les affligés"
    ],
    announcements: [
      "Permanence d'écoute et de visite aux malades et personnes endeuillées",
      "Formation à l'accompagnement du deuil et à la compassion ce samedi"
    ],
    membersList: [
      {
        id: 'dep-m-torrent-1',
        departmentId: 'torrent_amour',
        nom: "Consolation",
        prenom: "Torrent",
        telephone: "+229 97 88 99 00",
        roleInDepartment: "Responsable Torrent d'Amour",
        competences: ["Consolation", "Visite aux malades", "Accompagnement du deuil"],
        photoUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'tribus',
    name: "TRIBUS (Coordination des 12 Tribus)",
    description: "Les tribus regroupent tous les fidèles de l’Église. Elles sont subdivisées en 12 dont chacune d’elles porte le nom des 12 fils de Jacob. Chaque tribu porte une bénédiction (réf Deutéronome 28 : 1-14) et manifeste une vertu spirituelle (réf Galate 5 : 22). Elles travaillent à la communion fraternelle et au service de DIEU dans le culte.",
    leaderName: "MARCELLINE Z.",
    leaderTitle: "Superviseure Générale des Tribus",
    leaderPhone: "+229 96 25 85 87",
    leaderEmail: "marcelline.z@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 160,
    iconName: "Crown",
    bannerColor: "#C59A27",
    activities: [
      "Supervision des 12 Tribus : Ruben, Siméon, Lévi, Juda, Dan, Nephthali, Gad, Aser, Issacar, Zabulon, Joseph, Benjamin",
      "Coordination des Patriarches et Matriarches de chaque tribu",
      "Mobilisation des membres pour le service rotatif des cultes et offrandes",
      "Organisation des défis fraternels, compétitions saines et agapes de tribus"
    ],
    announcements: [
      "Grande journée de célébration et défilé des 12 Tribus au programme",
      "Bilan de participation des tribus aux cultes et réunions de prière"
    ],
    membersList: [
      {
        id: 'dep-m-tribus-1',
        departmentId: 'tribus',
        nom: "Z.",
        prenom: "Marcelline",
        telephone: "+229 96 25 85 87",
        email: "marcelline.z@vasesdhonneur.org",
        roleInDepartment: "Superviseure Générale des Tribus",
        competences: ["Coordination des 12 Tribus", "Gouvernance fraternelle", "Mobilisation générale"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  },
  {
    id: 'wedding_planner',
    name: "WEDDING PLANNER",
    description: "Ce Département est chargé d’organiser les différents mariages de l’église, il est l’interlocuteur entre l’église et les mariés.",
    leaderName: "ORNELLA ADJAHO",
    leaderTitle: "Responsable Wedding Planner",
    leaderPhone: "+229 62 91 55 37",
    leaderEmail: "ornella.wedding@vasesdhonneur.org",
    leaderPhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80",
    memberCount: 28,
    iconName: "Sparkles",
    bannerColor: "#C59A27",
    activities: [
      "Coordination logistique et protocolaire complète des cérémonies de mariage à l'église",
      "Interlocuteur officiel entre les futurs mariés, leurs familles et la chaire pastorale",
      "Planification du timing, entrée du cortège, échange des vœux et bénédiction nuptiale",
      "Conseils pratiques et accompagnement des prestataires pour un mariage sanctifié"
    ],
    announcements: [
      "Calendrier des célébrations de mariages du trimestre validé",
      "Guide protocolaire officiel du mariage chrétien disponible pour les fiancés"
    ],
    membersList: [
      {
        id: 'dep-m-wedding-1',
        departmentId: 'wedding_planner',
        nom: "ADJAHO",
        prenom: "Ornella",
        telephone: "+229 62 91 55 37",
        email: "ornella.wedding@vasesdhonneur.org",
        roleInDepartment: "Responsable Wedding Planner",
        competences: ["Coordination de mariages", "Protocole nuptial", "Organisation événementielle"],
        photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80"
      }
    ]
  }
];

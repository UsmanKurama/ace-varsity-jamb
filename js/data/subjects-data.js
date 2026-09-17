// Shared JAMB subjects data — single source of truth for the subjects grid,
// individual subject pages, and anywhere else subject metadata is needed.
// Real question counts always come from Supabase at runtime (see get_subject_question_stats);
// this file intentionally has no fake/estimated question count field.
window.SUBJECTS_DATA = [
    {
        "id": "english",
        "name": "Use of English",
        "category": "core",
        "icon": "fa-book",
        "color": "#1E3A8A",
        "description": "Compulsory for all candidates. Covers comprehension, grammar, lexis, and literature.",
        "slug": "english"
    },
    {
        "id": "mathematics",
        "name": "Mathematics",
        "category": "science",
        "icon": "fa-calculator",
        "color": "#059669",
        "description": "Covers algebra, geometry, trigonometry, statistics, and calculus.",
        "slug": "mathematics"
    },
    {
        "id": "physics",
        "name": "Physics",
        "category": "science",
        "icon": "fa-atom",
        "color": "#7C3AED",
        "description": "Mechanics, waves, optics, electricity, magnetism, and modern physics.",
        "slug": "physics"
    },
    {
        "id": "chemistry",
        "name": "Chemistry",
        "category": "science",
        "icon": "fa-flask",
        "color": "#DC2626",
        "description": "Organic, inorganic, and physical chemistry concepts.",
        "slug": "chemistry"
    },
    {
        "id": "biology",
        "name": "Biology",
        "category": "science",
        "icon": "fa-dna",
        "color": "#16A34A",
        "description": "Cell biology, genetics, ecology, physiology, and evolution.",
        "slug": "biology"
    },
    {
        "id": "agricultural-science",
        "name": "Agricultural Science",
        "category": "science",
        "icon": "fa-seedling",
        "color": "#65A30D",
        "description": "Crop production, animal husbandry, agricultural economics, and extension.",
        "slug": "agricultural-science"
    },
    {
        "id": "ict",
        "name": "Computer Studies / ICT",
        "category": "science",
        "icon": "fa-laptop-code",
        "color": "#2563EB",
        "description": "Computer hardware, software, programming, and data processing.",
        "slug": "ict"
    },
    {
        "id": "economics",
        "name": "Economics",
        "category": "commercial",
        "icon": "fa-chart-bar",
        "color": "#D97706",
        "description": "Microeconomics, macroeconomics, development economics, and trade.",
        "slug": "economics"
    },
    {
        "id": "commerce",
        "name": "Commerce",
        "category": "commercial",
        "icon": "fa-store",
        "color": "#7C3AED",
        "description": "Business principles, marketing, finance, and entrepreneurship.",
        "slug": "commerce"
    },
    {
        "id": "accounts",
        "name": "Principles of Accounts",
        "category": "commercial",
        "icon": "fa-file-invoice-dollar",
        "color": "#0D9488",
        "description": "Financial accounting, bookkeeping, and financial statements.",
        "slug": "accounts"
    },
    {
        "id": "government",
        "name": "Government",
        "category": "arts",
        "icon": "fa-gavel",
        "color": "#7C3AED",
        "description": "Political systems, governance, constitutional law, and public policy.",
        "slug": "government"
    },
    {
        "id": "literature-in-english",
        "name": "Literature in English",
        "category": "arts",
        "icon": "fa-book-open",
        "color": "#B91C1C",
        "description": "Prose, poetry, drama, and literary analysis.",
        "slug": "literature-in-english"
    },
    {
        "id": "history",
        "name": "History",
        "category": "arts",
        "icon": "fa-landmark",
        "color": "#92400E",
        "description": "Nigerian history, West African history, and world history.",
        "slug": "history"
    },
    {
        "id": "geography",
        "name": "Geography",
        "category": "arts",
        "icon": "fa-globe-africa",
        "color": "#0D9488",
        "description": "Physical geography, human geography, and cartography.",
        "slug": "geography"
    },
    {
        "id": "crs",
        "name": "Christian Religious Studies (CRS)",
        "category": "arts",
        "icon": "fa-church",
        "color": "#7C3AED",
        "description": "Biblical studies, Christian theology, and religious history.",
        "slug": "crs"
    },
    {
        "id": "irs",
        "name": "Islamic Studies (IRS)",
        "category": "arts",
        "icon": "fa-mosque",
        "color": "#0D9488",
        "description": "Quranic studies, Islamic history, and Islamic jurisprudence.",
        "slug": "irs"
    },
    {
        "id": "fine-arts",
        "name": "Art (Fine Arts)",
        "category": "arts",
        "icon": "fa-paintbrush",
        "color": "#7C3AED",
        "description": "Visual arts, design, painting, sculpture, and art history.",
        "slug": "fine-arts"
    },
    {
        "id": "music",
        "name": "Music",
        "category": "arts",
        "icon": "fa-music",
        "color": "#7C3AED",
        "description": "Music theory, history, composition, and performance.",
        "slug": "music"
    },
    {
        "id": "french",
        "name": "French",
        "category": "languages",
        "icon": "fa-language",
        "color": "#2563EB",
        "description": "French language, grammar, vocabulary, and literature.",
        "slug": "french"
    },
    {
        "id": "arabic",
        "name": "Arabic",
        "category": "languages",
        "icon": "fa-language",
        "color": "#7C3AED",
        "description": "Arabic language, grammar, vocabulary, and literature.",
        "slug": "arabic"
    },
    {
        "id": "hausa",
        "name": "Hausa",
        "category": "languages",
        "icon": "fa-language",
        "color": "#059669",
        "description": "Hausa language, grammar, vocabulary, and literature.",
        "slug": "hausa"
    },
    {
        "id": "igbo",
        "name": "Igbo",
        "category": "languages",
        "icon": "fa-language",
        "color": "#D97706",
        "description": "Igbo language, grammar, vocabulary, and literature.",
        "slug": "igbo"
    },
    {
        "id": "yoruba",
        "name": "Yoruba",
        "category": "languages",
        "icon": "fa-language",
        "color": "#7C3AED",
        "description": "Yoruba language, grammar, vocabulary, and literature.",
        "slug": "yoruba"
    },
    {
        "id": "home-economics",
        "name": "Home Economics",
        "category": "science",
        "icon": "fa-house",
        "color": "#DC2626",
        "description": "Food and nutrition, clothing and textiles, and home management.",
        "slug": "home-economics"
    },
    {
        "id": "phe",
        "name": "Physical and Health Education (PHE)",
        "category": "science",
        "icon": "fa-person-running",
        "color": "#059669",
        "description": "Physical fitness, sports science, first aid, and personal health.",
        "slug": "phe"
    }
];

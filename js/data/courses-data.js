// ========================================
// COURSE DISCOVERY DATA — "What Do You Want to Study?"
// Ace Varsity JAMB
//
// SAMPLE / PLACEHOLDER DATA NOTICE
// ---------------------------------------------------------------
// Course names, descriptions and career paths below are general
// knowledge and safe to show as-is.
//
// Every `subjectRequirement` is UNVERIFIED SAMPLE DATA. It reflects
// commonly known JAMB subject patterns but has NOT been checked
// against the current JAMB brochure or any specific institution's
// requirements. `verified: false` on every entry is intentional —
// do not flip it to true without checking it against an official
// JAMB/IBASS source and recording that source.
//
// Every `institutions` list is a small SAMPLE of well-known Nigerian
// universities for demonstration only. It is not a claim that the
// listed institution currently runs that exact programme or that no
// other institution does. Once real data exists (ideally in
// Supabase — see supabase/phase-g-courses-proposed.sql), replace
// this file's role: keep the same shape so the page components
// don't need to change, just swap the source of truth.
// ---------------------------------------------------------------

window.COURSE_CATEGORIES = [
  { id: 'medical-health', name: 'Medical & Health Sciences', icon: 'fa-stethoscope', color: '#DC2626' },
  { id: 'engineering', name: 'Engineering', icon: 'fa-gears', color: '#2563EB' },
  { id: 'computing-tech', name: 'Computing & Technology', icon: 'fa-laptop-code', color: '#7C3AED' },
  { id: 'natural-sciences', name: 'Natural & Applied Sciences', icon: 'fa-flask', color: '#059669' },
  { id: 'law', name: 'Law', icon: 'fa-scale-balanced', color: '#B45309' },
  { id: 'arts-humanities', name: 'Arts & Humanities', icon: 'fa-feather-pointed', color: '#BE185D' },
  { id: 'social-sciences', name: 'Social Sciences', icon: 'fa-people-group', color: '#0891B2' },
  { id: 'management-sciences', name: 'Management Sciences', icon: 'fa-briefcase', color: '#16A34A' },
  { id: 'environmental-sciences', name: 'Environmental Sciences', icon: 'fa-city', color: '#65A30D' },
  { id: 'agriculture', name: 'Agriculture', icon: 'fa-tractor', color: '#84CC16' },
  { id: 'education', name: 'Education', icon: 'fa-chalkboard-user', color: '#EA580C' },
  { id: 'pharmaceutical-sciences', name: 'Pharmaceutical Sciences', icon: 'fa-mortar-pestle', color: '#0D9488' },
  { id: 'religious-islamic-studies', name: 'Religious & Islamic Studies', icon: 'fa-mosque', color: '#7C2D12' },
  { id: 'creative-arts', name: 'Creative Arts', icon: 'fa-palette', color: '#DB2777' },
  { id: 'communication-media', name: 'Communication & Media', icon: 'fa-bullhorn', color: '#4338CA' },
  { id: 'allied-health', name: 'Allied Health Sciences', icon: 'fa-hand-holding-medical', color: '#0EA5E9' }
];

// Small sample institution list — see notice above.
window.SAMPLE_INSTITUTIONS = [
  { id: 'unilag', name: 'University of Lagos', state: 'Lagos', type: 'Federal' },
  { id: 'ui', name: 'University of Ibadan', state: 'Oyo', type: 'Federal' },
  { id: 'oau', name: 'Obafemi Awolowo University', state: 'Osun', type: 'Federal' },
  { id: 'unn', name: 'University of Nigeria, Nsukka', state: 'Enugu', type: 'Federal' },
  { id: 'abu', name: 'Ahmadu Bello University', state: 'Kaduna', type: 'Federal' },
  { id: 'futa', name: 'Federal University of Technology, Akure', state: 'Ondo', type: 'Federal' },
  { id: 'lasu', name: 'Lagos State University', state: 'Lagos', type: 'State' },
  { id: 'covenant', name: 'Covenant University', state: 'Ogun', type: 'Private' },
  { id: 'babcock', name: 'Babcock University', state: 'Ogun', type: 'Private' },
  { id: 'uniben', name: 'University of Benin', state: 'Edo', type: 'Federal' }
];

// Helper to keep every course entry the same shape.
function _course(c) {
  return Object.assign({
    verified: false,
    institutionIds: []
  }, c);
}

const REQ_NOTE = 'Requirements may vary by institution. Check the institution-specific requirement before registration.';

window.COURSES_DATA = [
  // ===== Medical & Health Sciences =====
  _course({
    id: 'medicine-and-surgery', slug: 'medicine-and-surgery', name: 'Medicine and Surgery',
    category: 'medical-health', aliases: ['mbbs', 'medicine', 'human medicine'],
    keywords: ['doctor', 'hospital', 'clinical'],
    shortDescription: 'Study the diagnosis, treatment and prevention of disease to train as a medical doctor.',
    about: 'A rigorous, multi-year programme combining pre-clinical sciences (anatomy, physiology, biochemistry) with clinical training in hospitals, leading to a medical degree.',
    careers: ['Medical Doctor', 'Surgeon', 'General Practitioner', 'Medical Researcher', 'Public Health Physician'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'oau', 'unn', 'abu']
  }),
  _course({
    id: 'dentistry', slug: 'dentistry', name: 'Dentistry',
    category: 'medical-health', aliases: ['dental surgery', 'bds'],
    keywords: ['dentist', 'oral health'],
    shortDescription: 'Train to diagnose and treat conditions of the teeth, gums and mouth.',
    about: 'Covers oral anatomy, dental materials and clinical dental practice, preparing graduates for a career in dental surgery.',
    careers: ['Dental Surgeon', 'Orthodontist', 'Oral Health Researcher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'oau']
  }),
  _course({
    id: 'nursing-science', slug: 'nursing-science', name: 'Nursing Science',
    category: 'medical-health', aliases: ['nursing', 'bnsc'],
    keywords: ['nurse', 'patient care'],
    shortDescription: 'Learn patient care, health promotion and clinical nursing practice.',
    about: 'Combines classroom study of human biology and health sciences with supervised clinical practice in hospitals and communities.',
    careers: ['Registered Nurse', 'Midwife', 'Community Health Nurse', 'Nurse Educator'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'uniben', 'babcock']
  }),
  _course({
    id: 'physiotherapy', slug: 'physiotherapy', name: 'Physiotherapy',
    category: 'medical-health', aliases: ['physical therapy'],
    keywords: ['rehabilitation', 'movement'],
    shortDescription: 'Study movement science and rehabilitation to help patients recover physical function.',
    about: 'Focuses on human anatomy, biomechanics and therapeutic exercise for injury recovery and long-term mobility.',
    careers: ['Physiotherapist', 'Sports Rehabilitation Specialist', 'Clinical Researcher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'oau', 'uniben']
  }),
  _course({
    id: 'medical-laboratory-science', slug: 'medical-laboratory-science', name: 'Medical Laboratory Science',
    category: 'medical-health', aliases: ['mls', 'lab science'],
    keywords: ['laboratory', 'diagnostics'],
    shortDescription: 'Learn to analyse laboratory specimens that help doctors diagnose disease.',
    about: 'Covers haematology, microbiology, chemical pathology and histopathology techniques used in medical diagnosis.',
    careers: ['Medical Laboratory Scientist', 'Pathology Technologist', 'Research Scientist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'unn', 'uniben']
  }),
  _course({
    id: 'radiography', slug: 'radiography', name: 'Radiography',
    category: 'medical-health', aliases: ['medical imaging', 'radiology'],
    keywords: ['x-ray', 'imaging', 'scan'],
    shortDescription: 'Study medical imaging techniques used to diagnose and monitor disease.',
    about: 'Covers physics of imaging, radiographic anatomy and safe use of X-ray, ultrasound and other imaging equipment.',
    careers: ['Radiographer', 'Sonographer', 'Radiology Technologist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui']
  }),

  // ===== Engineering =====
  _course({
    id: 'civil-engineering', slug: 'civil-engineering', name: 'Civil Engineering',
    category: 'engineering', aliases: ['structural engineering'],
    keywords: ['construction', 'buildings', 'roads', 'infrastructure'],
    shortDescription: 'Design and build infrastructure — roads, bridges, buildings and water systems.',
    about: 'Combines structural analysis, materials science and construction management to plan and deliver physical infrastructure.',
    careers: ['Civil Engineer', 'Structural Engineer', 'Site Engineer', 'Construction Project Manager'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'futa', 'abu', 'uniben']
  }),
  _course({
    id: 'mechanical-engineering', slug: 'mechanical-engineering', name: 'Mechanical Engineering',
    category: 'engineering', aliases: [],
    keywords: ['machines', 'manufacturing', 'thermodynamics'],
    shortDescription: 'Study the design and operation of machines, engines and mechanical systems.',
    about: 'Covers thermodynamics, mechanics, materials and manufacturing processes used to design mechanical systems.',
    careers: ['Mechanical Engineer', 'Design Engineer', 'Maintenance Engineer', 'Manufacturing Engineer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'futa', 'abu']
  }),
  _course({
    id: 'electrical-electronics-engineering', slug: 'electrical-electronics-engineering', name: 'Electrical/Electronics Engineering',
    category: 'engineering', aliases: ['electrical engineering', 'electronics engineering'],
    keywords: ['power', 'circuits', 'electronics'],
    shortDescription: 'Study electrical power systems, circuits and electronic devices.',
    about: 'Covers circuit theory, power systems, control systems and electronics, preparing graduates for roles across power, telecoms and electronics industries.',
    careers: ['Electrical Engineer', 'Electronics Engineer', 'Power Systems Engineer', 'Telecoms Engineer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'futa', 'abu', 'covenant']
  }),
  _course({
    id: 'chemical-engineering', slug: 'chemical-engineering', name: 'Chemical Engineering',
    category: 'engineering', aliases: [],
    keywords: ['process engineering', 'refinery'],
    shortDescription: 'Design processes that convert raw materials into useful chemical products.',
    about: 'Combines chemistry, physics and mathematics to design industrial processes used in refineries, manufacturing and materials production.',
    careers: ['Chemical Engineer', 'Process Engineer', 'Production Engineer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'futa']
  }),
  _course({
    id: 'petroleum-engineering', slug: 'petroleum-engineering', name: 'Petroleum Engineering',
    category: 'engineering', aliases: ['petroleum and gas engineering'],
    keywords: ['oil', 'gas', 'drilling'],
    shortDescription: 'Study the exploration, drilling and production of oil and gas resources.',
    about: 'Covers reservoir engineering, drilling technology and production operations for the oil and gas industry.',
    careers: ['Petroleum Engineer', 'Drilling Engineer', 'Reservoir Engineer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['futa', 'covenant']
  }),
  _course({
    id: 'agricultural-engineering', slug: 'agricultural-engineering', name: 'Agricultural Engineering',
    category: 'engineering', aliases: [],
    keywords: ['farm machinery', 'irrigation'],
    shortDescription: 'Apply engineering principles to farming, food processing and irrigation systems.',
    about: 'Covers farm machinery design, irrigation systems, soil and water engineering, and food processing technology.',
    careers: ['Agricultural Engineer', 'Irrigation Engineer', 'Food Processing Engineer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'abu']
  }),

  // ===== Computing & Technology =====
  _course({
    id: 'computer-science', slug: 'computer-science', name: 'Computer Science',
    category: 'computing-tech', aliases: ['comp sci', 'cs'],
    keywords: ['programming', 'software', 'algorithms', 'computer'],
    shortDescription: 'Study computing principles, software development, algorithms, systems and technology.',
    about: 'Covers programming, data structures, algorithms, databases and computer systems, forming the foundation for most tech careers.',
    careers: ['Software Developer', 'Systems Analyst', 'Data Analyst', 'Cybersecurity Specialist', 'Database Administrator', 'IT Consultant'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'alternative', options: ['chemistry', 'biology', 'geography', 'agricultural-science'], note: 'one relevant science subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'covenant', 'babcock']
  }),
  _course({
    id: 'computer-engineering', slug: 'computer-engineering', name: 'Computer Engineering',
    category: 'computing-tech', aliases: [],
    keywords: ['hardware', 'computer', 'embedded systems'],
    shortDescription: 'Study the design of computer hardware, embedded systems and the software that drives them.',
    about: 'Blends electrical engineering and computer science to design computer hardware, embedded systems and networks.',
    careers: ['Computer Engineer', 'Embedded Systems Engineer', 'Hardware Engineer', 'Network Engineer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'futa', 'covenant']
  }),
  _course({
    id: 'computer-education', slug: 'computer-education', name: 'Computer Education',
    category: 'computing-tech', aliases: ['education and computer science'],
    keywords: ['teaching', 'computer', 'ict teacher'],
    shortDescription: 'Combine computer science with teaching methodology to train as a computer studies teacher.',
    about: 'Prepares graduates to teach computer studies/ICT in secondary schools, combining subject knowledge with education theory and practice.',
    careers: ['ICT Teacher', 'Curriculum Developer', 'Educational Technologist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'alternative', options: ['physics', 'ict'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'lasu']
  }),
  _course({
    id: 'software-engineering', slug: 'software-engineering', name: 'Software Engineering',
    category: 'computing-tech', aliases: ['softeng'],
    keywords: ['software', 'development', 'programming', 'computer'],
    shortDescription: 'Focus on designing, building and maintaining large-scale, reliable software systems.',
    about: 'Emphasises software design principles, testing, project management and engineering practices for building robust software products.',
    careers: ['Software Engineer', 'Backend Developer', 'DevOps Engineer', 'Technical Lead'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'alternative', options: ['chemistry', 'biology', 'geography'], note: 'one relevant science subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['covenant', 'babcock']
  }),
  _course({
    id: 'information-technology', slug: 'information-technology', name: 'Information Technology',
    category: 'computing-tech', aliases: ['it'],
    keywords: ['it', 'networks', 'systems support', 'computer'],
    shortDescription: 'Study the practical application of computing to solve business and organisational problems.',
    about: 'Focuses on applied computing — networks, systems administration, IT support and business technology solutions.',
    careers: ['IT Officer', 'Network Administrator', 'Systems Support Specialist', 'IT Project Coordinator'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'alternative', options: ['physics', 'economics', 'geography'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['covenant', 'lasu']
  }),
  _course({
    id: 'cyber-security', slug: 'cyber-security', name: 'Cyber Security',
    category: 'computing-tech', aliases: ['cybersecurity', 'information security'],
    keywords: ['security', 'hacking', 'networks', 'computer'],
    shortDescription: 'Study how to protect computer systems, networks and data from digital threats.',
    about: 'Covers network security, cryptography, ethical hacking and digital forensics to protect systems from cyber threats.',
    careers: ['Cybersecurity Analyst', 'Penetration Tester', 'Security Consultant', 'Digital Forensics Specialist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'alternative', options: ['chemistry', 'biology', 'economics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['babcock', 'covenant']
  }),
  _course({
    id: 'information-systems', slug: 'information-systems', name: 'Information Systems',
    category: 'computing-tech', aliases: ['mis', 'management information systems'],
    keywords: ['business technology', 'data systems', 'computer'],
    shortDescription: 'Study how organisations use information technology to solve business problems.',
    about: 'Sits between computer science and business, focusing on how systems are designed and used to support organisational decision-making.',
    careers: ['Business Analyst', 'Systems Analyst', 'IT Project Manager', 'Data Systems Specialist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'alternative', options: ['economics', 'accounts', 'commerce'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['lasu', 'babcock']
  }),

  // ===== Natural & Applied Sciences =====
  _course({
    id: 'biochemistry', slug: 'biochemistry', name: 'Biochemistry',
    category: 'natural-sciences', aliases: [],
    keywords: ['chemistry', 'biology', 'molecules'],
    shortDescription: 'Study the chemical processes that occur within living organisms.',
    about: 'Covers metabolism, molecular biology and enzymology, forming a foundation for research, healthcare and biotechnology careers.',
    careers: ['Biochemist', 'Research Scientist', 'Quality Control Analyst', 'Biotechnologist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'unn']
  }),
  _course({
    id: 'microbiology', slug: 'microbiology', name: 'Microbiology',
    category: 'natural-sciences', aliases: [],
    keywords: ['bacteria', 'viruses', 'microorganisms'],
    shortDescription: 'Study microorganisms — bacteria, viruses, fungi — and their impact on health and industry.',
    about: 'Covers microbial genetics, immunology and industrial microbiology, with applications in health, food and environmental science.',
    careers: ['Microbiologist', 'Quality Assurance Scientist', 'Research Scientist', 'Public Health Analyst'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'uniben']
  }),
  _course({
    id: 'physics-bsc', slug: 'physics-bsc', name: 'Physics',
    category: 'natural-sciences', aliases: ['bsc physics'],
    keywords: ['science', 'mechanics', 'energy'],
    shortDescription: 'Study the fundamental laws governing matter, energy, motion and the universe.',
    about: 'Covers mechanics, electromagnetism, quantum physics and thermodynamics, preparing graduates for research, engineering-adjacent and tech careers.',
    careers: ['Physicist', 'Research Scientist', 'Data Analyst', 'Science Educator'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'alternative', options: ['chemistry', 'biology'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['ui', 'oau']
  }),
  _course({
    id: 'chemistry-bsc', slug: 'chemistry-bsc', name: 'Chemistry',
    category: 'natural-sciences', aliases: ['bsc chemistry'],
    keywords: ['science', 'compounds', 'reactions'],
    shortDescription: 'Study the composition, properties and reactions of matter.',
    about: 'Covers organic, inorganic and physical chemistry, forming a base for careers in research, industry, and further studies in health sciences.',
    careers: ['Chemist', 'Quality Control Analyst', 'Research Scientist', 'Science Educator'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'alternative', options: ['physics', 'biology'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['ui', 'unn']
  }),
  _course({
    id: 'mathematics-bsc', slug: 'mathematics-bsc', name: 'Mathematics',
    category: 'natural-sciences', aliases: ['bsc mathematics'],
    keywords: ['numbers', 'statistics', 'calculus'],
    shortDescription: 'Study pure and applied mathematics, from algebra to calculus and beyond.',
    about: 'Builds strong analytical and problem-solving skills applicable to finance, data science, research and education.',
    careers: ['Data Scientist', 'Actuary', 'Mathematics Teacher', 'Research Analyst'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'alternative', options: ['chemistry', 'economics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['ui', 'unilag']
  }),
  _course({
    id: 'statistics', slug: 'statistics', name: 'Statistics',
    category: 'natural-sciences', aliases: [],
    keywords: ['data', 'probability', 'analytics'],
    shortDescription: 'Study data collection, analysis and interpretation to inform decision-making.',
    about: 'Covers probability theory, statistical modelling and data analysis techniques used across research, business and government.',
    careers: ['Statistician', 'Data Analyst', 'Actuary', 'Research Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'alternative', options: ['physics', 'economics', 'chemistry'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui']
  }),
  _course({
    id: 'geology', slug: 'geology', name: 'Geology',
    category: 'natural-sciences', aliases: ['geosciences'],
    keywords: ['earth science', 'rocks', 'minerals'],
    shortDescription: 'Study the Earth\u2019s structure, materials and processes.',
    about: 'Covers mineralogy, structural geology and geophysics, relevant to mining, oil and gas, and environmental careers.',
    careers: ['Geologist', 'Petroleum Geologist', 'Mining Engineer Support', 'Environmental Consultant'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'alternative', options: ['physics', 'geography', 'biology'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'unn']
  }),

  // ===== Law =====
  _course({
    id: 'law', slug: 'law', name: 'Law',
    category: 'law', aliases: ['llb', 'legal studies'],
    keywords: ['legal', 'barrister', 'solicitor'],
    shortDescription: 'Study legal systems, principles and practice to train as a legal professional.',
    about: 'Covers constitutional law, contract law, criminal law and legal methodology, forming the foundation for practice at the Nigerian Law School.',
    careers: ['Lawyer/Barrister', 'Legal Advisor', 'Judge (after practice)', 'Corporate Counsel', 'Legislative Aide'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['government', 'crs', 'irs', 'literature-in-english', 'history', 'french'], note: 'any three relevant arts/social science subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'oau', 'abu']
  }),

  // ===== Arts & Humanities =====
  _course({
    id: 'english-language', slug: 'english-language', name: 'English Language',
    category: 'arts-humanities', aliases: ['english studies'],
    keywords: ['literature', 'linguistics', 'writing'],
    shortDescription: 'Study the structure, use and literature of the English language.',
    about: 'Covers linguistics, literature and communication skills, useful for careers in writing, publishing, media and education.',
    careers: ['English Teacher', 'Editor', 'Content Writer', 'Communications Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['literature-in-english'] },
        { type: 'alternative', options: ['government', 'history', 'crs'], note: 'relevant arts subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['ui', 'unn']
  }),
  _course({
    id: 'history-and-international-studies', slug: 'history-and-international-studies', name: 'History and International Studies',
    category: 'arts-humanities', aliases: ['history'],
    keywords: ['politics', 'diplomacy', 'past events'],
    shortDescription: 'Study historical events and their influence on today\u2019s international relations.',
    about: 'Combines historical analysis with international relations theory, useful for diplomacy, research and public service careers.',
    careers: ['Diplomat', 'Historian', 'Policy Analyst', 'Foreign Affairs Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['history'] },
        { type: 'alternative', options: ['government', 'crs', 'irs', 'literature-in-english'], note: 'relevant arts subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['ui', 'oau']
  }),
  _course({
    id: 'linguistics', slug: 'linguistics', name: 'Linguistics',
    category: 'arts-humanities', aliases: [],
    keywords: ['language', 'phonetics'],
    shortDescription: 'Study the scientific analysis of human language and its structures.',
    about: 'Covers phonetics, syntax, semantics and sociolinguistics — the scientific study of how language works.',
    careers: ['Linguist', 'Language Teacher', 'Translator', 'Speech Therapist Support'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['literature-in-english', 'government', 'history', 'french'], note: 'relevant arts subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'ui']
  }),
  _course({
    id: 'philosophy', slug: 'philosophy', name: 'Philosophy',
    category: 'arts-humanities', aliases: [],
    keywords: ['ethics', 'logic', 'reasoning'],
    shortDescription: 'Study fundamental questions about knowledge, ethics, logic and existence.',
    about: 'Develops critical thinking and reasoning through the study of classical and contemporary philosophical thought.',
    careers: ['Ethicist', 'Policy Analyst', 'Writer', 'Academic Researcher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['crs', 'irs', 'government', 'literature-in-english'], note: 'relevant arts subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['ui', 'unn']
  }),

  // ===== Social Sciences =====
  _course({
    id: 'economics', slug: 'economics', name: 'Economics',
    category: 'social-sciences', aliases: [],
    keywords: ['finance', 'markets', 'trade'],
    shortDescription: 'Study how individuals, businesses and governments allocate scarce resources.',
    about: 'Covers microeconomics, macroeconomics and quantitative methods, applicable to finance, policy and business careers.',
    careers: ['Economist', 'Financial Analyst', 'Policy Advisor', 'Investment Analyst'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['economics'] },
        { type: 'alternative', options: ['government', 'accounts', 'geography'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'oau']
  }),
  _course({
    id: 'political-science', slug: 'political-science', name: 'Political Science',
    category: 'social-sciences', aliases: ['politics'],
    keywords: ['government', 'policy', 'governance'],
    shortDescription: 'Study political systems, governance, public policy and international relations.',
    about: 'Covers political theory, comparative politics and public administration, preparing graduates for governance and policy careers.',
    careers: ['Political Analyst', 'Civil Servant', 'Policy Researcher', 'Diplomat'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['government'] },
        { type: 'alternative', options: ['economics', 'history', 'crs'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'unn']
  }),
  _course({
    id: 'sociology', slug: 'sociology', name: 'Sociology',
    category: 'social-sciences', aliases: [],
    keywords: ['society', 'social behaviour'],
    shortDescription: 'Study human society, social relationships and institutions.',
    about: 'Examines how societies function, covering social structures, culture and social change.',
    careers: ['Social Researcher', 'Human Resources Officer', 'Community Development Officer', 'Policy Analyst'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['government', 'economics', 'crs', 'history'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui']
  }),
  _course({
    id: 'psychology', slug: 'psychology', name: 'Psychology',
    category: 'social-sciences', aliases: [],
    keywords: ['mind', 'behaviour', 'mental health'],
    shortDescription: 'Study the human mind and behaviour, from cognition to mental health.',
    about: 'Covers cognitive, developmental and clinical psychology, forming a foundation for careers in mental health, HR and research.',
    careers: ['Psychologist', 'Counsellor', 'HR Specialist', 'Research Assistant'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['chemistry', 'mathematics', 'government', 'economics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'covenant']
  }),

  // ===== Management Sciences =====
  _course({
    id: 'accounting', slug: 'accounting', name: 'Accounting',
    category: 'management-sciences', aliases: ['accountancy'],
    keywords: ['finance', 'bookkeeping', 'audit'],
    shortDescription: 'Study financial recording, reporting and analysis for businesses and organisations.',
    about: 'Covers financial accounting, auditing, taxation and management accounting, leading toward professional accounting certification.',
    careers: ['Accountant', 'Auditor', 'Tax Consultant', 'Financial Controller'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['accounts'] },
        { type: 'alternative', options: ['economics', 'commerce'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'lasu', 'covenant']
  }),
  _course({
    id: 'business-administration', slug: 'business-administration', name: 'Business Administration',
    category: 'management-sciences', aliases: ['business admin'],
    keywords: ['management', 'business', 'entrepreneurship'],
    shortDescription: 'Study the principles of managing and growing organisations.',
    about: 'Covers management theory, marketing, finance and operations, preparing graduates for roles across many industries.',
    careers: ['Business Manager', 'Entrepreneur', 'Operations Officer', 'Management Consultant'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'alternative', options: ['economics', 'accounts', 'commerce'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'covenant', 'babcock']
  }),
  _course({
    id: 'banking-and-finance', slug: 'banking-and-finance', name: 'Banking and Finance',
    category: 'management-sciences', aliases: [],
    keywords: ['finance', 'banking', 'investment'],
    shortDescription: 'Study financial institutions, markets and investment principles.',
    about: 'Covers monetary policy, financial markets, investment analysis and banking operations.',
    careers: ['Banker', 'Investment Analyst', 'Financial Planner', 'Credit Analyst'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['economics'] },
        { type: 'alternative', options: ['accounts', 'commerce'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'lasu']
  }),
  _course({
    id: 'marketing', slug: 'marketing', name: 'Marketing',
    category: 'management-sciences', aliases: [],
    keywords: ['advertising', 'branding', 'sales'],
    shortDescription: 'Study how organisations promote and sell products and services.',
    about: 'Covers consumer behaviour, branding, market research and digital marketing strategy.',
    careers: ['Marketing Executive', 'Brand Manager', 'Market Researcher', 'Digital Marketer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'alternative', options: ['economics', 'accounts', 'commerce'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['lasu', 'covenant']
  }),
  _course({
    id: 'insurance', slug: 'insurance', name: 'Insurance',
    category: 'management-sciences', aliases: [],
    keywords: ['risk management', 'actuarial'],
    shortDescription: 'Study risk assessment and management through insurance principles.',
    about: 'Covers insurance law, risk management and actuarial basics for careers in the insurance and risk sectors.',
    careers: ['Insurance Underwriter', 'Risk Manager', 'Claims Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['economics'] },
        { type: 'alternative', options: ['accounts', 'commerce'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['lasu']
  }),

  // ===== Environmental Sciences =====
  _course({
    id: 'architecture', slug: 'architecture', name: 'Architecture',
    category: 'environmental-sciences', aliases: [],
    keywords: ['building design', 'design'],
    shortDescription: 'Study the design of buildings and the spaces around them.',
    about: 'Combines design creativity with technical knowledge of structures, materials and building regulations.',
    careers: ['Architect', 'Urban Designer', 'Interior Designer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'alternative', options: ['chemistry', 'geography', 'fine-arts'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'futa', 'covenant']
  }),
  _course({
    id: 'urban-and-regional-planning', slug: 'urban-and-regional-planning', name: 'Urban and Regional Planning',
    category: 'environmental-sciences', aliases: ['town planning'],
    keywords: ['city planning', 'land use'],
    shortDescription: 'Study how to plan and manage the growth of towns and cities.',
    about: 'Covers land use planning, transportation and urban policy for sustainable city development.',
    careers: ['Urban Planner', 'Regional Planner', 'Land Use Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['geography'] },
        { type: 'alternative', options: ['economics', 'physics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['futa', 'unn']
  }),
  _course({
    id: 'estate-management', slug: 'estate-management', name: 'Estate Management',
    category: 'environmental-sciences', aliases: ['real estate'],
    keywords: ['property', 'valuation'],
    shortDescription: 'Study property valuation, management and real estate development.',
    about: 'Covers property law, valuation techniques and facilities management for careers in real estate.',
    careers: ['Estate Surveyor', 'Property Manager', 'Real Estate Valuer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['economics'] },
        { type: 'alternative', options: ['geography', 'physics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'lasu']
  }),
  _course({
    id: 'quantity-surveying', slug: 'quantity-surveying', name: 'Quantity Surveying',
    category: 'environmental-sciences', aliases: [],
    keywords: ['construction costs', 'building economics'],
    shortDescription: 'Study construction cost estimation and management.',
    about: 'Covers cost planning, contract administration and construction economics for building projects.',
    careers: ['Quantity Surveyor', 'Cost Consultant', 'Construction Estimator'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'alternative', options: ['chemistry', 'economics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['futa', 'unn']
  }),

  // ===== Agriculture =====
  _course({
    id: 'agricultural-science-degree', slug: 'agricultural-science-degree', name: 'Agricultural Science',
    category: 'agriculture', aliases: ['agriculture'],
    keywords: ['farming', 'crops', 'livestock'],
    shortDescription: 'Study crop and livestock production, and agricultural systems.',
    about: 'Covers soil science, crop production, animal husbandry and agricultural economics.',
    careers: ['Agricultural Officer', 'Farm Manager', 'Agribusiness Consultant'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics', 'agricultural-science'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'abu', 'futa']
  }),
  _course({
    id: 'animal-science', slug: 'animal-science', name: 'Animal Science',
    category: 'agriculture', aliases: [],
    keywords: ['livestock', 'animal husbandry'],
    shortDescription: 'Study livestock production, nutrition and animal health management.',
    about: 'Covers animal breeding, nutrition and husbandry practices for livestock production systems.',
    careers: ['Animal Scientist', 'Livestock Farm Manager', 'Feed Formulation Specialist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'agricultural-science'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'abu']
  }),
  _course({
    id: 'crop-science', slug: 'crop-science', name: 'Crop Science',
    category: 'agriculture', aliases: ['crop production'],
    keywords: ['plants', 'farming'],
    shortDescription: 'Study crop production, plant breeding and soil management.',
    about: 'Covers plant physiology, crop protection and soil fertility management for sustainable crop production.',
    careers: ['Crop Scientist', 'Agronomist', 'Extension Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'agricultural-science'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn']
  }),
  _course({
    id: 'agricultural-economics', slug: 'agricultural-economics', name: 'Agricultural Economics',
    category: 'agriculture', aliases: [],
    keywords: ['farm economics', 'agribusiness'],
    shortDescription: 'Study the economics of agricultural production, markets and policy.',
    about: 'Applies economic theory to farming and agribusiness, covering markets, farm management and rural development.',
    careers: ['Agricultural Economist', 'Agribusiness Analyst', 'Policy Researcher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'compulsory', options: ['economics'] },
        { type: 'alternative', options: ['chemistry', 'biology', 'agricultural-science'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'abu']
  }),
  _course({
    id: 'forestry-and-wildlife', slug: 'forestry-and-wildlife', name: 'Forestry and Wildlife',
    category: 'agriculture', aliases: ['forestry'],
    keywords: ['conservation', 'ecology'],
    shortDescription: 'Study forest management, wildlife conservation and ecology.',
    about: 'Covers forest ecology, wildlife management and conservation practices.',
    careers: ['Forestry Officer', 'Wildlife Conservationist', 'Environmental Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'geography', 'agricultural-science'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'futa']
  }),

  // ===== Education =====
  _course({
    id: 'education-and-english', slug: 'education-and-english', name: 'Education and English Language',
    category: 'education', aliases: ['education/english'],
    keywords: ['teaching', 'english teacher'],
    shortDescription: 'Combine English studies with teacher training to become a subject teacher.',
    about: 'Blends English language and literature study with education theory and teaching practice.',
    careers: ['English Teacher', 'Curriculum Developer', 'Educational Consultant'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['literature-in-english'] },
        { type: 'alternative', options: ['government', 'history'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'lasu']
  }),
  _course({
    id: 'education-and-mathematics', slug: 'education-and-mathematics', name: 'Education and Mathematics',
    category: 'education', aliases: ['education/mathematics'],
    keywords: ['teaching', 'maths teacher'],
    shortDescription: 'Combine mathematics study with teacher training to become a maths teacher.',
    about: 'Blends mathematics content knowledge with education theory and classroom teaching practice.',
    careers: ['Mathematics Teacher', 'Curriculum Developer', 'Educational Consultant'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['mathematics'] },
        { type: 'alternative', options: ['physics', 'chemistry'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'abu']
  }),
  _course({
    id: 'education-and-biology', slug: 'education-and-biology', name: 'Education and Biology',
    category: 'education', aliases: ['education/biology'],
    keywords: ['teaching', 'biology teacher'],
    shortDescription: 'Combine biology study with teacher training to become a science teacher.',
    about: 'Blends biological science with education theory, preparing graduates to teach biology at secondary level.',
    careers: ['Biology Teacher', 'Science Curriculum Developer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['chemistry', 'physics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn']
  }),
  _course({
    id: 'guidance-and-counselling', slug: 'guidance-and-counselling', name: 'Guidance and Counselling',
    category: 'education', aliases: [],
    keywords: ['counsellor', 'student support'],
    shortDescription: 'Study how to support students\u2019 academic, social and emotional development.',
    about: 'Covers counselling theory and educational psychology for roles supporting students in schools.',
    careers: ['School Counsellor', 'Student Affairs Officer', 'Career Counsellor'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['biology', 'government', 'crs', 'economics'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'lasu']
  }),

  // ===== Pharmaceutical Sciences =====
  _course({
    id: 'pharmacy', slug: 'pharmacy', name: 'Pharmacy',
    category: 'pharmaceutical-sciences', aliases: ['pharmd', 'pharmaceutical sciences'],
    keywords: ['drugs', 'medication'],
    shortDescription: 'Study the development, effects and safe use of medicines.',
    about: 'Covers pharmacology, pharmaceutical chemistry and clinical pharmacy practice, leading to licensure as a pharmacist.',
    careers: ['Pharmacist', 'Clinical Pharmacist', 'Pharmaceutical Sales/Regulatory Officer', 'Drug Researcher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['physics'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui', 'oau']
  }),

  // ===== Religious & Islamic Studies =====
  _course({
    id: 'christian-religious-studies', slug: 'christian-religious-studies', name: 'Christian Religious Studies',
    category: 'religious-islamic-studies', aliases: ['crs degree'],
    keywords: ['theology', 'religion'],
    shortDescription: 'Study Christian theology, scripture and religious practice.',
    about: 'Covers biblical studies, church history and theology for roles in ministry, education and research.',
    careers: ['Religious Studies Teacher', 'Chaplain', 'Researcher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['crs'] },
        { type: 'alternative', options: ['history', 'government', 'literature-in-english'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'ui']
  }),
  _course({
    id: 'islamic-studies', slug: 'islamic-studies', name: 'Islamic Studies',
    category: 'religious-islamic-studies', aliases: [],
    keywords: ['theology', 'religion'],
    shortDescription: 'Study Islamic theology, jurisprudence and history.',
    about: 'Covers Islamic law, history and theology for roles in education, research and religious leadership.',
    careers: ['Islamic Studies Teacher', 'Researcher', 'Religious Affairs Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['irs'] },
        { type: 'alternative', options: ['arabic', 'history', 'government'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['abu', 'unn']
  }),
  _course({
    id: 'religious-and-cultural-studies', slug: 'religious-and-cultural-studies', name: 'Religious and Cultural Studies',
    category: 'religious-islamic-studies', aliases: [],
    keywords: ['culture', 'religion', 'comparative religion'],
    shortDescription: 'Study religion in its cultural, social and comparative context.',
    about: 'Covers comparative religion, cultural studies and their intersections with society.',
    careers: ['Cultural Studies Researcher', 'Religious Education Teacher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['crs', 'irs', 'history', 'government'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn']
  }),

  // ===== Creative Arts =====
  _course({
    id: 'fine-and-applied-arts', slug: 'fine-and-applied-arts', name: 'Fine and Applied Arts',
    category: 'creative-arts', aliases: ['fine arts'],
    keywords: ['painting', 'sculpture', 'design'],
    shortDescription: 'Study visual arts, design and creative expression.',
    about: 'Covers painting, sculpture, graphic design and art history, preparing graduates for creative and design careers.',
    careers: ['Graphic Designer', 'Illustrator', 'Art Director', 'Studio Artist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['fine-arts'] },
        { type: 'alternative', options: ['government', 'literature-in-english', 'economics'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'unn']
  }),
  _course({
    id: 'music', slug: 'music', name: 'Music',
    category: 'creative-arts', aliases: [],
    keywords: ['performance', 'composition'],
    shortDescription: 'Study music theory, composition and performance.',
    about: 'Covers music theory, performance practice and composition across genres.',
    careers: ['Musician', 'Music Teacher', 'Sound Engineer', 'Composer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['music'] },
        { type: 'alternative', options: ['government', 'literature-in-english'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'unn']
  }),
  _course({
    id: 'theatre-arts', slug: 'theatre-arts', name: 'Theatre Arts',
    category: 'creative-arts', aliases: ['dramatic arts'],
    keywords: ['drama', 'acting', 'performance'],
    shortDescription: 'Study drama, performance and theatre production.',
    about: 'Covers acting, directing, playwriting and stagecraft for careers in theatre, film and media.',
    careers: ['Actor', 'Director', 'Playwright', 'Theatre Producer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['literature-in-english'] },
        { type: 'alternative', options: ['government', 'crs', 'music'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui']
  }),
  _course({
    id: 'film-and-multimedia-studies', slug: 'film-and-multimedia-studies', name: 'Film and Multimedia Studies',
    category: 'creative-arts', aliases: ['film studies'],
    keywords: ['filmmaking', 'video production'],
    shortDescription: 'Study filmmaking, video production and multimedia storytelling.',
    about: 'Covers cinematography, editing, screenwriting and multimedia production techniques.',
    careers: ['Filmmaker', 'Video Editor', 'Multimedia Producer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['literature-in-english', 'government', 'fine-arts'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag']
  }),

  // ===== Communication & Media =====
  _course({
    id: 'mass-communication', slug: 'mass-communication', name: 'Mass Communication',
    category: 'communication-media', aliases: ['mass comm'],
    keywords: ['journalism', 'media', 'broadcasting'],
    shortDescription: 'Study journalism, broadcasting and public communication.',
    about: 'Covers journalism, public relations, broadcasting and media theory for careers across the media industry.',
    careers: ['Journalist', 'Broadcaster', 'Public Relations Officer', 'Content Strategist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['government', 'literature-in-english', 'economics'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'lasu', 'covenant']
  }),
  _course({
    id: 'journalism', slug: 'journalism', name: 'Journalism',
    category: 'communication-media', aliases: [],
    keywords: ['news', 'reporting'],
    shortDescription: 'Study news gathering, writing and reporting across media platforms.',
    about: 'Covers news writing, investigative reporting and media ethics for careers in journalism.',
    careers: ['Journalist', 'News Editor', 'Investigative Reporter'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['literature-in-english'] },
        { type: 'alternative', options: ['government', 'history'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['lasu']
  }),
  _course({
    id: 'public-relations', slug: 'public-relations', name: 'Public Relations',
    category: 'communication-media', aliases: ['pr'],
    keywords: ['branding', 'communications'],
    shortDescription: 'Study strategic communication and reputation management.',
    about: 'Covers strategic communication, media relations and reputation management for organisations.',
    careers: ['PR Officer', 'Communications Manager', 'Brand Strategist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['government', 'economics', 'literature-in-english'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['covenant']
  }),
  _course({
    id: 'media-and-communication-studies', slug: 'media-and-communication-studies', name: 'Media and Communication Studies',
    category: 'communication-media', aliases: [],
    keywords: ['media theory', 'digital media'],
    shortDescription: 'Study media theory, digital media and communication in society.',
    about: 'Combines media theory with practical digital communication skills for the modern media landscape.',
    careers: ['Digital Media Strategist', 'Content Producer', 'Media Researcher'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'alternative', options: ['government', 'literature-in-english', 'economics'], note: 'relevant subjects' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['babcock']
  }),

  // ===== Allied Health Sciences =====
  _course({
    id: 'public-health', slug: 'public-health', name: 'Public Health',
    category: 'allied-health', aliases: [],
    keywords: ['community health', 'epidemiology'],
    shortDescription: 'Study population health, disease prevention and health promotion.',
    about: 'Covers epidemiology, health policy and community health interventions to improve population health outcomes.',
    careers: ['Public Health Officer', 'Epidemiologist', 'Health Programme Manager'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics', 'economics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['ui', 'uniben']
  }),
  _course({
    id: 'nutrition-and-dietetics', slug: 'nutrition-and-dietetics', name: 'Nutrition and Dietetics',
    category: 'allied-health', aliases: ['nutrition'],
    keywords: ['diet', 'food science'],
    shortDescription: 'Study the science of food, nutrition and dietary health.',
    about: 'Covers nutrition science, dietetics and food safety for careers in clinical and community nutrition.',
    careers: ['Dietitian', 'Nutritionist', 'Food Safety Officer'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn', 'uniben']
  }),
  _course({
    id: 'environmental-health-science', slug: 'environmental-health-science', name: 'Environmental Health Science',
    category: 'allied-health', aliases: [],
    keywords: ['sanitation', 'public safety'],
    shortDescription: 'Study how environmental factors affect human health.',
    about: 'Covers sanitation, occupational health and environmental risk assessment.',
    careers: ['Environmental Health Officer', 'Occupational Health Specialist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'geography'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unn']
  }),
  _course({
    id: 'physiology', slug: 'physiology', name: 'Physiology',
    category: 'allied-health', aliases: [],
    keywords: ['body systems', 'human function'],
    shortDescription: 'Study how the body\u2019s systems function, individually and together.',
    about: 'Covers cellular, systemic and integrative physiology, forming a foundation for health science and research careers.',
    careers: ['Physiologist', 'Research Scientist', 'Health Science Educator'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui']
  }),
  _course({
    id: 'anatomy', slug: 'anatomy', name: 'Anatomy',
    category: 'allied-health', aliases: [],
    keywords: ['human body structure'],
    shortDescription: 'Study the structure of the human body, from cells to organ systems.',
    about: 'Covers gross anatomy, histology and embryology, forming a base for medical and allied health careers.',
    careers: ['Anatomist', 'Medical Illustrator', 'Research Scientist'],
    subjectRequirement: {
      subjects: [
        { type: 'compulsory', options: ['english'] },
        { type: 'compulsory', options: ['chemistry'] },
        { type: 'compulsory', options: ['biology'] },
        { type: 'alternative', options: ['physics', 'mathematics'], note: 'one relevant subject' }
      ],
      note: REQ_NOTE
    },
    institutionIds: ['unilag', 'ui']
  })
];

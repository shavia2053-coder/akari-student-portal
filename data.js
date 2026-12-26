// Fixed content: skills, guides and sample listings.
// Listings for real students live in the Supabase "opportunities" table, not here.
window.AKARI_DATA = {
  types: ['Internship', 'Graduate Job', 'Scholarship', 'Postgraduate'],
  fields: ['Business', 'Marketing', 'Technology', 'Design', 'Finance', 'Social Impact'],
  years: ['1st year', '2nd year', '3rd year', '4th year', 'Graduate'],
  locations: ['Anywhere', 'Tokyo', 'Osaka', 'Kyoto', 'Japan', 'Singapore', 'Remote'],

  // skill name: a first step a student can take this week
  skills: {
    'Analytics': 'Take one public dataset and write down three findings from it.',
    'Communication': 'Present a class project in five minutes and ask two people for feedback.',
    'Content': 'Write and publish two short posts about something you are studying.',
    'Design': 'Redesign one screen of an app you use and explain each change.',
    'Excel': 'Build a personal budget that uses SUMIFS and a pivot table.',
    'JavaScript': 'Build a small to-do page and put it online.',
    'Leadership': 'Run one event or project for a club, and note the result.',
    'Presentation': 'Turn an essay into a six-slide talk.',
    'Problem Solving': 'Write up one problem you solved: situation, options, result.',
    'Project Management': 'Plan a group assignment with owners and dates, then review it.',
    'Python': 'Write a script that cleans a CSV file and prints a summary.',
    'Research': 'Interview three students about one problem and summarise the patterns.',
    'Sales': 'Practise explaining one product to three different people.',
    'SQL': 'Learn SELECT, WHERE, GROUP BY and JOIN on a practice database.',
    'Social Media': 'Run a club account for a month and track what works.',
    'Teamwork': 'Write one example of a team disagreement you helped to resolve.',
    'Writing': 'Edit an old essay down to half its length.'
  },

  guides: [
    { id: 'cv', icon: '▤', title: 'Build a CV that stands out', category: 'Applications', fields: [], stage: 'late', desc: 'Create a clear, achievement-focused student CV.', steps: ['Start with your name, contact details and a concise profile.', 'List your degree, relevant coursework and projects.', 'Describe achievements with action verbs and measurable results where possible.', 'Tailor skills to the opportunity and proofread before submitting.'] },
    { id: 'interview', icon: '◉', title: 'Prepare for your first interview', category: 'Interview skills', fields: [], stage: 'late', desc: 'Build confidence with practical interview techniques.', steps: ['Research the organisation and the role.', 'Prepare examples using Situation, Task, Action and Result (STAR).', 'Practise a short self-introduction and common questions.', 'Prepare two thoughtful questions and send a thank-you note afterwards.'] },
    { id: 'tech', icon: '⌘', title: 'Your pathway into technology', category: 'Career pathways', fields: ['Technology'], stage: 'early', desc: 'Explore data, software and digital innovation careers.', steps: ['Identify a role: data analyst, developer or product specialist.', 'Build foundational skills in SQL, Python or design as appropriate.', 'Create a small portfolio project with a clear explanation.', 'Apply to internships and seek feedback from mentors.'] },
    { id: 'business', icon: '↗', title: 'Explore business and marketing careers', category: 'Career pathways', fields: ['Business', 'Marketing', 'Finance'], stage: 'early', desc: 'Understand common entry-level roles and skills.', steps: ['Compare analyst, marketing and operations roles.', 'Practise spreadsheet analysis and presentation skills.', 'Document a university project as a portfolio case study.', 'Network with alumni and apply for relevant internships.'] },
    { id: 'study', icon: '◇', title: 'Plan your postgraduate studies', category: 'Further education', fields: [], stage: 'late', desc: 'Choose a programme and organise your funding search.', steps: ['Compare programmes, prerequisites and career outcomes.', 'Check tuition, funding and application dates.', 'Request academic references early.', 'Draft a personal statement aligned with your goals.'] },
    { id: 'mentor', icon: '☏', title: 'Connect with a career adviser', category: 'Student support', fields: [], stage: 'early', desc: 'Prepare for a one-to-one career guidance session.', steps: ['Identify the career questions you want to discuss.', 'Bring your CV and a shortlist of opportunities.', 'Contact your university career centre to request an appointment.', 'Agree on next steps and review your progress.'] }
  ],

  // Invented examples. Shown only while config.js has no Supabase details.
  samples: [
    [1, 'Digital Marketing Internship', 'BrightPath Studio', 'Internship', 'Tokyo, Japan', 'Marketing', 'Communication, Analytics, Content', 20, 'Help a creative team develop campaigns, analyse performance and create digital content.', 'Hybrid', '2,3,4'],
    [2, 'Junior Business Analyst', 'Nexus Advisory', 'Graduate Job', 'Tokyo, Japan', 'Business', 'Analytics, SQL, Communication', 27, 'Work with consultants to turn business data into actionable recommendations.', 'Full-time', '4,G'],
    [3, 'Global Futures Scholarship', 'Example Foundation', 'Scholarship', 'Japan', 'Business', 'Leadership, Research', 41, 'Financial support for students pursuing international studies and social impact.', 'Funding', '1,2,3'],
    [4, 'Data Analytics Internship', 'Orbit Labs', 'Internship', 'Remote', 'Technology', 'SQL, Python, Analytics', 6, 'Explore real datasets, build reports and support data-driven product decisions.', 'Remote', '3,4'],
    [5, 'MSc Digital Innovation', 'Horizon University', 'Postgraduate', 'Singapore', 'Technology', 'Research, Analytics, Leadership', 65, 'Explore digital transformation, technology strategy and innovation management.', 'Full-time', '4,G'],
    [6, 'Product Design Internship', 'Studio Nova', 'Internship', 'Tokyo, Japan', 'Design', 'Design, Communication, Research', 35, 'Research user needs and help design intuitive digital experiences.', 'Hybrid', ''],
    [7, 'Graduate Finance Associate', 'Cedar Capital', 'Graduate Job', 'Singapore', 'Finance', 'Analytics, Excel, Communication', 48, 'Support financial analysis, reporting and business planning.', 'Full-time', '4,G'],
    [8, 'Social Impact Fellowship', 'Tomorrow Collective', 'Scholarship', 'Remote', 'Social Impact', 'Leadership, Communication, Research', 56, 'Develop a community project with mentorship and a learning stipend.', 'Remote', ''],
    [9, 'Software Engineering Trainee', 'Bluewave Systems', 'Graduate Job', 'Tokyo, Japan', 'Technology', 'Python, SQL, Problem Solving', 51, 'Build and test software alongside an experienced engineering team.', 'Full-time', '4,G']
  ]
};

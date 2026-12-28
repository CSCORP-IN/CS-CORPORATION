export const SAMPLE_PROFILES = {
  architect: {
    id: 'sample-architect',
    label: 'Enterprise Software Architect',
    badge: 'Senior Tech',
    data: {
      personal: {
        fullName: 'Aarav Chaudhary',
        jobTitle: 'Principal Enterprise Software Architect',
        email: 'aarav.chaudhary@cscorp.in',
        phone: '+91 98110 42890',
        location: 'Noida, India (Open to Global Remote)',
        website: 'cscorp.in',
        linkedin: 'linkedin.com/in/aarav-chaudhary',
        github: 'github.com/CSCORP-IN',
        photo: '',
      },
      summary:
        'Enterprise Software & Cloud Architect with 9+ years of experience designing high-availability EAM, microservices, and full-stack digital platforms. Proven track record leading cross-functional teams of 15+ engineers, cutting infrastructure latency by 42%, and delivering zero-downtime cloud migrations across manufacturing and energy enterprises.',
      experience: [
        {
          id: 'exp-1',
          role: 'Lead Enterprise Architect',
          company: 'CS Corporation Technologies',
          location: 'Noida, India',
          startDate: 'Jan 2023',
          endDate: 'Present',
          current: true,
          bullets: [
            'Architected cloud-native Enterprise Asset Management (MAS 9) and REST/JSON integration gateways handling 2.4M+ daily API transactions at 99.98% uptime.',
            'Spearheaded React + Node.js internal developer portal adoption across 6 business units, reducing onboarding time by 48%.',
            'Mentored 14 senior engineers through architecture review boards, automated CI/CD quality gates, and security compliance audits.',
          ],
        },
        {
          id: 'exp-2',
          role: 'Senior Full-Stack Engineer',
          company: 'Meridian Global Systems',
          location: 'Bengaluru, India',
          startDate: 'Jul 2019',
          endDate: 'Dec 2022',
          current: false,
          bullets: [
            'Redesigned distributed analytics pipeline using Node.js, PostgreSQL, and Redis, slashing p95 query latency from 1.8s to 210ms.',
            'Built automated Jython & Python workflow orchestration modules saving 1,200+ manual operational hours annually.',
            'Partnered with Product and DevOps to cut AWS & OpenShift cloud spend by $145K/year through container right-sizing.',
          ],
        },
        {
          id: 'exp-3',
          role: 'Software Development Engineer',
          company: 'Vertex Digital Solutions',
          location: 'Gurugram, India',
          startDate: 'Jun 2017',
          endDate: 'Jun 2019',
          current: false,
          bullets: [
            'Delivered 12+ enterprise web modules in React, TypeScript, and Express with 94% automated test coverage.',
            'Engineered role-based access control (RBAC) and OAuth2 SSO layer serving 35,000+ active enterprise users.',
          ],
        },
      ],
      education: [
        {
          id: 'edu-1',
          degree: 'B.Tech in Computer Science & Engineering',
          institution: 'Delhi Technological University (DTU)',
          location: 'New Delhi, India',
          startDate: '2013',
          endDate: '2017',
          gpa: '8.9 / 10.0 CGPA',
          highlights: 'Dean’s Merit List • President, Software Engineering Society',
        },
      ],
      skills: [
        {
          id: 'sk-1',
          category: 'Architecture & Cloud',
          items: ['Microservices', 'AWS', 'Red Hat OpenShift', 'Docker', 'Kubernetes', 'REST / GraphQL'],
          level: 95,
        },
        {
          id: 'sk-2',
          category: 'Languages & Frameworks',
          items: ['TypeScript', 'React', 'Node.js', 'Python', 'Java', 'Tailwind CSS'],
          level: 92,
        },
        {
          id: 'sk-3',
          category: 'Enterprise & Data',
          items: ['IBM Maximo MAS 8/9', 'PostgreSQL', 'MongoDB', 'Redis', 'Kafka', 'CI/CD'],
          level: 90,
        },
      ],
      projects: [
        {
          id: 'proj-1',
          name: 'CSCorp Knowledge & Docs Platform',
          role: 'Creator & Architect',
          tech: 'React 19, Vite, Node.js, MongoDB Atlas',
          link: 'cscorp.in/docs',
          startDate: '2024',
          endDate: 'Present',
          description:
            'Built an enterprise technical playbook portal and live bootcamp platform serving 18,000+ monthly engineering readers.',
        },
        {
          id: 'proj-2',
          name: 'Realtime EAM Telemetry Bridge',
          role: 'Lead Engineer',
          tech: 'Python, Kafka, FastAPI, Docker',
          link: 'github.com/CSCORP-IN/telemetry-bridge',
          startDate: '2023',
          endDate: '2024',
          description:
            'Event-driven IoT predictive maintenance ingestion service reducing unplanned equipment downtime by 29%.',
        },
      ],
      certifications: [
        {
          id: 'cert-1',
          name: 'AWS Certified Solutions Architect – Professional',
          issuer: 'Amazon Web Services',
          date: '2024',
          credentialId: 'AWS-PSA-88412',
        },
        {
          id: 'cert-2',
          name: 'IBM Maximo Application Suite Functional & Technical Architect',
          issuer: 'IBM',
          date: '2023',
          credentialId: 'IBM-MAS-2023',
        },
      ],
      languages: [
        { id: 'lang-1', name: 'English', proficiency: 'Fluent / Bilingual' },
        { id: 'lang-2', name: 'Hindi', proficiency: 'Native' },
      ],
      awards: [
        {
          id: 'aw-1',
          title: 'Enterprise Innovation Excellence Award',
          issuer: 'CS Corporation Annual Summit',
          date: '2025',
          description: 'Recognized for zero-downtime multi-region platform modernization.',
        },
      ],
      customSection: {
        title: 'Publications & Speaking',
        items: [
          {
            id: 'cust-1',
            heading: 'Scaling MIF REST Integrations in Enterprise Clouds',
            subheading: 'CSCorp Engineering Playbook',
            date: '2025',
            description: 'Authored practical production guide read by 10,000+ enterprise architects.',
          },
        ],
      },
    },
  },

  executive: {
    id: 'sample-executive',
    label: 'VP Supply Chain & Operations',
    badge: 'Executive',
    data: {
      personal: {
        fullName: 'Anant Vikram Singh',
        jobTitle: 'Vice President – Global Supply Chain & Operations',
        email: 'anant.singh@executive-mail.in',
        phone: '+91 98201 77412',
        location: 'Mumbai, India',
        website: 'anantoperations.com',
        linkedin: 'linkedin.com/in/anant-vikram-ops',
        github: '',
        photo: '',
      },
      summary:
        'Transformational Operations & Supply Chain Executive with 14+ years driving P&L accountability ($240M+ annual spend), pan-India logistics transformation, and S&OP excellence. Consistently delivers 15–22% working-capital optimization while lifting On-Time In-Full (OTIF) fulfillment above 98.5%.',
      experience: [
        {
          id: 'exp-1',
          role: 'Vice President – Supply Chain & Distribution',
          company: 'Apex Consumer Industries Ltd.',
          location: 'Mumbai, India',
          startDate: 'Mar 2021',
          endDate: 'Present',
          current: true,
          bullets: [
            'Direct end-to-end supply chain network across 14 regional fulfillment hubs, 420+ distributors, and a 380-member operations organization.',
            'Negotiated multi-year 3PL and freight consolidation contracts generating ₹38 Cr ($4.6M) in annual logistics savings.',
            'Implemented AI-assisted demand forecasting and ERP control tower, cutting stockouts by 34% and reducing inventory days from 52 to 36.',
          ],
        },
        {
          id: 'exp-2',
          role: 'Director of Operations & Procurement',
          company: 'Bharat Industrial Logistics',
          location: 'Pune, India',
          startDate: 'May 2016',
          endDate: 'Feb 2021',
          current: false,
          bullets: [
            'Led nationwide warehouse automation rollout across 6 mega-hubs, improving pick-pack throughput by 41%.',
            'Managed strategic vendor portfolio of 160+ Tier-1 suppliers with 99.1% SLA compliance.',
          ],
        },
      ],
      education: [
        {
          id: 'edu-1',
          degree: 'MBA in Operations & Supply Chain Management',
          institution: 'Indian Institute of Management (IIM) Lucknow',
          location: 'Lucknow, India',
          startDate: '2012',
          endDate: '2014',
          gpa: 'Top 10% of Cohort',
          highlights: 'Supply Chain Club Secretary • Best Capstone Strategy Award',
        },
        {
          id: 'edu-2',
          degree: 'B.E. in Mechanical Engineering',
          institution: 'Pune Institute of Engineering',
          location: 'Pune, India',
          startDate: '2007',
          endDate: '2011',
          gpa: '8.4 / 10.0',
          highlights: 'First Class with Distinction',
        },
      ],
      skills: [
        {
          id: 'sk-1',
          category: 'Executive Leadership',
          items: ['P&L Management', 'S&OP Transformation', 'Board Reporting', 'M&A Integration'],
          level: 96,
        },
        {
          id: 'sk-2',
          category: 'Supply Chain & Ops',
          items: ['Network Design', 'Strategic Sourcing', 'Lean Six Sigma', '3PL Logistics', 'SAP S/4HANA'],
          level: 94,
        },
      ],
      projects: [
        {
          id: 'proj-1',
          name: 'Project Velocity — Pan-India Hub Consolidation',
          role: 'Executive Sponsor',
          tech: 'SAP IBP, Power BI, Warehouse WMS',
          link: '',
          startDate: '2022',
          endDate: '2024',
          description:
            'Consolidated 26 legacy depots into 14 automated regional hubs, improving OTIF from 89% to 98.7%.',
        },
      ],
      certifications: [
        {
          id: 'cert-1',
          name: 'APICS Certified Supply Chain Professional (CSCP)',
          issuer: 'ASCM',
          date: '2019',
          credentialId: 'ASCM-99201',
        },
        {
          id: 'cert-2',
          name: 'Lean Six Sigma Black Belt',
          issuer: 'ASQ',
          date: '2018',
          credentialId: 'ASQ-BB-4410',
        },
      ],
      languages: [
        { id: 'lang-1', name: 'English', proficiency: 'Executive Fluency' },
        { id: 'lang-2', name: 'Hindi', proficiency: 'Native' },
      ],
      awards: [
        {
          id: 'aw-1',
          title: 'Supply Chain Leader of the Year',
          issuer: 'India Logistics Conclave',
          date: '2024',
          description: 'Honored for resilient digital supply network transformation.',
        },
      ],
      customSection: {
        title: 'Board & Advisory Roles',
        items: [
          {
            id: 'cust-1',
            heading: 'Industry Advisory Member',
            subheading: 'National Logistics Efficiency Council',
            date: '2023 – Present',
            description: 'Advise startups and manufacturing leaders on multimodal freight optimization.',
          },
        ],
      },
    },
  },

  designer: {
    id: 'sample-designer',
    label: 'Senior Product Designer',
    badge: 'Creative UI/UX',
    data: {
      personal: {
        fullName: 'Meera Kapoor',
        jobTitle: 'Senior Product Designer & Design Systems Lead',
        email: 'meera@kapoordesign.studio',
        phone: '+91 97654 19820',
        location: 'Bengaluru, India',
        website: 'kapoordesign.studio',
        linkedin: 'linkedin.com/in/meera-kapoor-ux',
        github: 'dribbble.com/meerakapoor',
        photo: '',
      },
      summary:
        'Human-centered Product Designer with 6+ years crafting intuitive B2B SaaS workflows, scalable Figma design systems, and consumer mobile apps. Passionate about bridging crisp minimalist typography with measurable conversion lifts (+31% activation across flagship products).',
      experience: [
        {
          id: 'exp-1',
          role: 'Lead Product Designer',
          company: 'NovaPay Fintech',
          location: 'Bengaluru, India',
          startDate: 'Aug 2022',
          endDate: 'Present',
          current: true,
          bullets: [
            'Created "Aura" multi-brand Figma design system (140+ accessible tokens & components), accelerating design-to-dev handoff by 2.4x.',
            'Redesigned merchant onboarding and checkout experience, increasing completed signups by 31% and reducing support tickets by 44%.',
            'Facilitated bi-weekly usability testing sessions with 50+ SMB owners to validate mobile-first billing flows.',
          ],
        },
        {
          id: 'exp-2',
          role: 'Product Designer',
          company: 'Craftly Digital',
          location: 'Hyderabad, India',
          startDate: 'Jun 2019',
          endDate: 'Jul 2022',
          current: false,
          bullets: [
            'Designed end-to-end analytics dashboards and collaborative workspaces used by 120K+ monthly creators.',
            'Collaborated closely with React frontend engineers on micro-interactions, dark mode parity, and WCAG AA accessibility.',
          ],
        },
      ],
      education: [
        {
          id: 'edu-1',
          degree: 'B.Des in Interaction & Communication Design',
          institution: 'National Institute of Design (NID)',
          location: 'Ahmedabad, India',
          startDate: '2015',
          endDate: '2019',
          gpa: '8.7 / 10.0',
          highlights: 'Best Graduation UX Project • Design Exhibition Lead',
        },
      ],
      skills: [
        {
          id: 'sk-1',
          category: 'Design & Prototyping',
          items: ['Figma', 'Design Systems', 'Framer', 'Interactive Prototyping', 'Motion Design'],
          level: 96,
        },
        {
          id: 'sk-2',
          category: 'Research & Strategy',
          items: ['User Interviews', 'Information Architecture', 'Usability Testing', 'WCAG Accessibility'],
          level: 90,
        },
        {
          id: 'sk-3',
          category: 'Frontend Fluency',
          items: ['HTML/CSS', 'Tailwind CSS', 'React Basics', 'Design Tokens'],
          level: 82,
        },
      ],
      projects: [
        {
          id: 'proj-1',
          name: 'Aura Design System v3',
          role: 'Design Systems Architect',
          tech: 'Figma Variables, Storybook, Tokens Studio',
          link: 'kapoordesign.studio/aura',
          startDate: '2023',
          endDate: '2024',
          description:
            'Unified typography, spacing, and accessible color architecture adopted across web, iOS, and Android apps.',
        },
      ],
      certifications: [
        {
          id: 'cert-1',
          name: 'Nielsen Norman Group UX Certification',
          issuer: 'NN/g',
          date: '2022',
          credentialId: 'NNG-UX-7721',
        },
      ],
      languages: [
        { id: 'lang-1', name: 'English', proficiency: 'Fluent' },
        { id: 'lang-2', name: 'Hindi', proficiency: 'Native' },
      ],
      awards: [
        {
          id: 'aw-1',
          title: 'Red Dot Honorable Mention – Digital Product UI',
          issuer: 'Red Dot Design',
          date: '2024',
          description: 'Recognized for NovaPay merchant mobile dashboard.',
        },
      ],
      customSection: {
        title: 'Community & Mentorship',
        items: [
          {
            id: 'cust-1',
            heading: 'ADPList Design Mentor',
            subheading: 'Top 5% Mentor',
            date: '2023 – Present',
            description: 'Mentored 60+ early-career designers on portfolio storytelling and design critiques.',
          },
        ],
      },
    },
  },

  fresher: {
    id: 'sample-fresher',
    label: 'CS Graduate / Fresher',
    badge: 'Campus Placement',
    data: {
      personal: {
        fullName: 'Rohan Sharma',
        jobTitle: 'Software Engineer (Full-Stack & AI)',
        email: 'rohan.sharma.dev@gmail.com',
        phone: '+91 96502 31845',
        location: 'New Delhi, India',
        website: 'rohansharma.dev',
        linkedin: 'linkedin.com/in/rohan-sharma-cs',
        github: 'github.com/rohansharma-dev',
        photo: '',
      },
      summary:
        'Final-year B.Tech Computer Science graduate (9.1 CGPA) with hands-on internship experience building React & Node.js applications, strong Data Structures & Algorithms fundamentals (650+ problems solved), and a passion for clean, scalable web products.',
      experience: [
        {
          id: 'exp-1',
          role: 'Software Engineering Intern',
          company: 'CloudPulse Labs',
          location: 'Gurugram, India (Hybrid)',
          startDate: 'May 2025',
          endDate: 'Aug 2025',
          current: false,
          bullets: [
            'Built real-time webhook monitoring dashboard in React, TypeScript, and Tailwind CSS used by 400+ beta developers.',
            'Optimized REST API pagination and MongoDB compound indexes, reducing dashboard load time by 52%.',
            'Wrote 45+ unit and integration tests using Vitest and Supertest, raising backend test coverage from 61% to 84%.',
          ],
        },
      ],
      education: [
        {
          id: 'edu-1',
          degree: 'B.Tech in Computer Science & Engineering',
          institution: 'Netaji Subhas University of Technology (NSUT)',
          location: 'New Delhi, India',
          startDate: '2022',
          endDate: '2026',
          gpa: '9.12 / 10.0 CGPA',
          highlights: 'Coursework: Data Structures, DBMS, OS, Computer Networks, Machine Learning',
        },
        {
          id: 'edu-2',
          degree: 'Senior Secondary (Class XII – CBSE PCM)',
          institution: 'Delhi Public School, R.K. Puram',
          location: 'New Delhi, India',
          startDate: '2020',
          endDate: '2022',
          gpa: '96.4%',
          highlights: 'Subject Topper in Computer Science (99/100)',
        },
      ],
      skills: [
        {
          id: 'sk-1',
          category: 'Languages',
          items: ['C++', 'JavaScript (ES6+)', 'TypeScript', 'Python', 'SQL'],
          level: 92,
        },
        {
          id: 'sk-2',
          category: 'Web & Frameworks',
          items: ['React.js', 'Next.js', 'Node.js', 'Express.js', 'Tailwind CSS'],
          level: 90,
        },
        {
          id: 'sk-3',
          category: 'Tools & Databases',
          items: ['PostgreSQL', 'MongoDB', 'Git & GitHub', 'Docker', 'Linux'],
          level: 85,
        },
      ],
      projects: [
        {
          id: 'proj-1',
          name: 'CodeSync — Collaborative Interview IDE',
          role: 'Full-Stack Developer',
          tech: 'React, Socket.IO, Node.js, Monaco Editor, Redis',
          link: 'github.com/rohansharma-dev/codesync',
          startDate: 'Jan 2025',
          endDate: 'Apr 2025',
          description:
            'Real-time collaborative code editor with live execution sandbox, video notes, and room persistence supporting 50+ concurrent users.',
        },
        {
          id: 'proj-2',
          name: 'FinTrack AI Expense Classifier',
          role: 'Creator',
          tech: 'Python, FastAPI, React, scikit-learn',
          link: 'github.com/rohansharma-dev/fintrack-ai',
          startDate: 'Sep 2024',
          endDate: 'Dec 2024',
          description:
            'Automated SMS/CSV expense categorization engine achieving 93% classification accuracy with interactive monthly analytics.',
        },
      ],
      certifications: [
        {
          id: 'cert-1',
          name: 'Meta Front-End Developer Professional Certificate',
          issuer: 'Coursera / Meta',
          date: '2024',
          credentialId: 'META-FE-9912',
        },
      ],
      languages: [
        { id: 'lang-1', name: 'English', proficiency: 'Fluent' },
        { id: 'lang-2', name: 'Hindi', proficiency: 'Native' },
      ],
      awards: [
        {
          id: 'aw-1',
          title: 'Smart India Hackathon – National Finalist',
          issuer: 'Ministry of Education, Govt. of India',
          date: '2025',
          description: 'Top 5 among 1,800+ participating engineering teams nationwide.',
        },
        {
          id: 'aw-2',
          title: 'Knight Badge on LeetCode (Top 4.5%)',
          issuer: 'LeetCode',
          date: '2025',
          description: 'Max rating 1920+ with 650+ algorithmic problems solved.',
        },
      ],
      customSection: {
        title: 'Positions of Responsibility',
        items: [
          {
            id: 'cust-1',
            heading: 'Technical Lead',
            subheading: 'Google Developer Student Club (GDSC NSUT)',
            date: '2024 – 2025',
            description: 'Organized 6 hands-on web development workshops attended by 500+ students.',
          },
        ],
      },
    },
  },
};

export const createBlankResumeData = () => ({
  personal: {
    fullName: 'Your Full Name',
    jobTitle: 'Target Role / Headline',
    email: 'you@example.com',
    phone: '+91 90000 00000',
    location: 'City, Country',
    website: '',
    linkedin: '',
    github: '',
    photo: '',
  },
  summary:
    'Results-driven professional with expertise in delivering high-impact solutions, collaborating across teams, and driving measurable business growth.',
  experience: [
    {
      id: `exp-${Date.now()}`,
      role: 'Job Title',
      company: 'Company Name',
      location: 'City',
      startDate: 'Jan 2024',
      endDate: 'Present',
      current: true,
      bullets: [
        'Led key initiative that improved team efficiency by 25%.',
        'Collaborated with cross-functional stakeholders to ship deliverables ahead of schedule.',
      ],
    },
  ],
  education: [
    {
      id: `edu-${Date.now()}`,
      degree: 'Degree / Program Name',
      institution: 'University or College Name',
      location: 'City',
      startDate: '2020',
      endDate: '2024',
      gpa: '',
      highlights: '',
    },
  ],
  skills: [
    {
      id: `sk-${Date.now()}`,
      category: 'Core Skills',
      items: ['Communication', 'Problem Solving', 'Project Management'],
      level: 85,
    },
  ],
  projects: [],
  certifications: [],
  languages: [{ id: `lang-${Date.now()}`, name: 'English', proficiency: 'Fluent' }],
  awards: [],
  customSection: {
    title: 'Additional Information',
    items: [],
  },
});

export const cloneData = (obj) => JSON.parse(JSON.stringify(obj));

// Sitemap Generator for PadhaiXpress
const baseUrl = 'https://www.padhaixpress.in';

export const sitemapData = [
  {
    url: '/',
    title: 'PadhaiXpress - High-Quality Study Materials, Workbooks & Print-Ready PDFs',
    description: 'PadhaiXpress is an innovative educational platform providing high-quality study materials, workbooks, and print-ready PDFs for students and lifelong learners.',
    priority: 1.0,
    changefreq: 'daily'
  },
  {
    url: '/about',
    title: 'About Us - PadhaiXpress Educational Platform',
    description: 'Learn about PadhaiXpress mission to make learning accessible, engaging, and affordable for everyone. Discover our team and educational vision.',
    priority: 0.8,
    changefreq: 'monthly'
  },
  {
    url: '/contact',
    title: 'Contact Us - PadhaiXpress Support',
    description: 'Get in touch with PadhaiXpress for support, feedback, or inquiries about our educational materials and services.',
    priority: 0.7,
    changefreq: 'monthly'
  },
  {
    url: '/workbook',
    title: 'Workbooks - Academic Study Materials | PadhaiXpress',
    description: 'Browse comprehensive workbooks for all academic years and semesters. High-quality study materials for school and college students.',
    priority: 0.9,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/firstyearoddsem',
    title: 'First Year Odd Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for First Year Odd Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/firstyearevensem',
    title: 'First Year Even Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for First Year Even Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/secondyearoddsem',
    title: 'Second Year Odd Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for Second Year Odd Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/secondyearevensem',
    title: 'Second Year Even Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for Second Year Even Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/thirdyearoddsem',
    title: 'Third Year Odd Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for Third Year Odd Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/thirdyearevensem',
    title: 'Third Year Even Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for Third Year Even Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/fourthyearoddsem',
    title: 'Fourth Year Odd Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for Fourth Year Odd Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/workbook/year1/fourthyearevensem',
    title: 'Fourth Year Even Semester Workbooks - PadhaiXpress',
    description: 'Comprehensive workbooks for Fourth Year Even Semester students. Download high-quality study materials and print-ready PDFs.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/notes',
    title: 'Study Notes - Academic Resources | PadhaiXpress',
    description: 'Access comprehensive study notes and academic resources. High-quality educational content for students at all levels.',
    priority: 0.8,
    changefreq: 'weekly'
  },
  {
    url: '/recycle',
    title: 'Recycle & Donate - Sustainable Education | PadhaiXpress',
    description: 'Support sustainable education through our recycle and donate program. Contribute to making education accessible for all.',
    priority: 0.7,
    changefreq: 'monthly'
  },
  {
    url: '/project',
    title: 'Projects - Academic Projects & Resources | PadhaiXpress',
    description: 'Explore academic projects and resources. Comprehensive project materials for students and educators.',
    priority: 0.7,
    changefreq: 'monthly'
  },
  {
    url: '/capstone-diary',
    title: 'Capstone Diary Printing - PadhaiXpress',
    description: 'Upload your capstone diary PDF and get it printed, bound and delivered near KL University, Vijayawada.',
    priority: 0.7,
    changefreq: 'monthly'
  },
  {
    url: '/shipping',
    title: 'Shipping Policy - PadhaiXpress',
    description: 'Read the PadhaiXpress shipping and delivery policy for workbooks, notes and print orders.',
    priority: 0.4,
    changefreq: 'yearly'
  },
  {
    url: '/cancellation',
    title: 'Cancellation Policy - PadhaiXpress',
    description: 'Read the PadhaiXpress cancellation and refund policy for workbook and print orders.',
    priority: 0.4,
    changefreq: 'yearly'
  },
  {
    url: '/signin',
    title: 'Sign In - PadhaiXpress Account',
    description: 'Sign in to your PadhaiXpress account to access personalized study materials and track your learning progress.',
    priority: 0.6,
    changefreq: 'monthly'
  },
  {
    url: '/signup',
    title: 'Sign Up - Create PadhaiXpress Account',
    description: 'Create your PadhaiXpress account to access high-quality study materials, workbooks, and educational resources.',
    priority: 0.6,
    changefreq: 'monthly'
  },
  {
    url: '/terms',
    title: 'Terms and Conditions - PadhaiXpress',
    description: 'Read PadhaiXpress terms and conditions and user agreement for our educational platform and services.',
    priority: 0.4,
    changefreq: 'yearly'
  },
  {
    url: '/privacy',
    title: 'Privacy Policy - PadhaiXpress',
    description: 'Learn about PadhaiXpress privacy policy and how we protect your data on our educational platform.',
    priority: 0.4,
    changefreq: 'yearly'
  }
];

export const generateXMLSitemap = () => {
  const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>';
  const urlsetStart = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
  const urlsetEnd = '</urlset>';
  
  const urls = sitemapData.map(item => {
    const lastmod = new Date().toISOString().split('T')[0];
    return `  <url>
    <loc>${baseUrl}${item.url}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`;
  }).join('\n');
  
  return `${xmlHeader}\n${urlsetStart}\n${urls}\n${urlsetEnd}`;
};

export const getPageSEOData = (pathname) => {
  const page = sitemapData.find(item => item.url === pathname);
  if (page) {
    return {
      title: page.title,
      description: page.description,
      keywords: generateKeywordsForPage(pathname),
      canonicalUrl: page.url,
      structuredData: generateStructuredDataForPage(pathname, page)
    };
  }
  
  // Default SEO data
  return {
    title: 'PadhaiXpress - High-Quality Study Materials, Workbooks & Print-Ready PDFs',
    description: 'PadhaiXpress is an innovative educational platform providing high-quality study materials, workbooks, and print-ready PDFs.',
    keywords: 'PadhaiXpress, study materials, workbooks, educational platform, print-ready PDFs',
    canonicalUrl: pathname,
    structuredData: null
  };
};

const generateKeywordsForPage = (pathname) => {
  const keywordMap = {
    '/': 'PadhaiXpress, study materials, workbooks, educational platform, print-ready PDFs, school students, college students, learning resources',
    '/about': 'PadhaiXpress about, educational platform, learning mission, student resources, academic materials',
    '/contact': 'PadhaiXpress contact, support, feedback, educational platform help',
    '/workbook': 'workbooks, academic workbooks, study materials, semester workbooks, college workbooks, student workbooks',
    '/notes': 'study notes, academic notes, educational resources, student notes, learning materials',
    '/recycle': 'recycle education, donate books, sustainable education, educational donation, student support',
    '/project': 'print PDF, project printing, custom printing, PadhaiXpress print',
    '/capstone-diary': 'capstone diary printing, capstone diary binding, KL University capstone',
    '/shipping': 'PadhaiXpress shipping policy, delivery policy',
    '/cancellation': 'PadhaiXpress cancellation policy, refund policy',
    '/signin': 'PadhaiXpress login, sign in, account access, student portal',
    '/signup': 'PadhaiXpress registration, create account, student signup, educational platform account'
  };
  
  return keywordMap[pathname] || 'PadhaiXpress, educational platform, study materials, workbooks';
};

const generateStructuredDataForPage = (pathname, page) => {
  const baseStructuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": page.title,
    "description": page.description,
    "url": `${baseUrl}${page.url}`,
    "mainEntity": {
      "@type": "Organization",
      "name": "PadhaiXpress",
      "url": baseUrl,
      "description": "Innovative educational platform providing high-quality study materials, workbooks, and print-ready PDFs"
    }
  };

  // Add specific structured data for different page types
  if (pathname.includes('/workbook')) {
    baseStructuredData["@type"] = "CollectionPage";
    baseStructuredData["about"] = {
      "@type": "EducationalOrganization",
      "name": "PadhaiXpress",
      "description": "Educational platform providing academic workbooks and study materials"
    };
  }

  if (pathname === '/') {
    baseStructuredData["@type"] = "WebSite";
    baseStructuredData["potentialAction"] = {
      "@type": "SearchAction",
      "target": `${baseUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string"
    };
  }

  return baseStructuredData;
}; 
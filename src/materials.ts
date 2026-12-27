import { canonical, initial, type Catalog } from "../shared/domain";
type Reading = [string, string];
const mdn = "https://developer.mozilla.org/en-US/docs/Web/";
const guides: Record<string, Reading[]> = {
  React: [
    ["React · Quick start", "https://react.dev/learn"],
    ["Practice · Managing state", "https://react.dev/learn/managing-state"],
  ],
  JavaScript: [
    ["MDN · JavaScript guide", mdn + "JavaScript/Guide"],
    [
      "Practice · JavaScript exercises",
      "https://exercism.org/tracks/javascript/exercises",
    ],
  ],
  Testing: [
    ["Vitest · Write your first test", "https://vitest.dev/guide/"],
    [
      "Testing Library · Test a React component",
      "https://testing-library.com/docs/react-testing-library/example-intro/",
    ],
  ],
  "Node.js": [
    [
      "Node.js · Getting started",
      "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs",
    ],
  ],
  MongoDB: [
    ["MongoDB · CRUD operations", "https://www.mongodb.com/docs/manual/crud/"],
  ],
  TypeScript: [
    [
      "TypeScript · Handbook",
      "https://www.typescriptlang.org/docs/handbook/intro.html",
    ],
  ],
  Docker: [
    ["Docker · First container", "https://docs.docker.com/get-started/"],
  ],
  Git: [
    ["Pro Git · Book", "https://git-scm.com/book/en/v2"],
    ["Practice · Git branching", "https://learngitbranching.js.org/"],
  ],
  SQL: [
    [
      "PostgreSQL · SQL tutorial",
      "https://www.postgresql.org/docs/current/tutorial-sql.html",
    ],
    ["Practice · SQLBolt", "https://sqlbolt.com/"],
  ],
  Python: [
    ["Python · Tutorial", "https://docs.python.org/3/tutorial/"],
    [
      "Practice · Python exercises",
      "https://exercism.org/tracks/python/exercises",
    ],
  ],
  AWS: [["AWS · Getting started", "https://aws.amazon.com/getting-started/"]],
  CSS: [
    ["web.dev · Learn CSS", "https://web.dev/learn/css"],
    ["Practice · Flexbox Froggy", "https://flexboxfroggy.com/"],
  ],
  HTML: [["web.dev · Learn HTML", "https://web.dev/learn/html"]],
  "Next.js": [
    ["Next.js · Build a dashboard", "https://nextjs.org/learn/dashboard-app"],
  ],
  "Tailwind CSS": [
    [
      "Tailwind · Utility classes",
      "https://tailwindcss.com/docs/styling-with-utility-classes",
    ],
  ],
  Bootstrap: [
    [
      "Bootstrap · Introduction",
      "https://getbootstrap.com/docs/5.3/getting-started/introduction/",
    ],
  ],
  Sass: [["Sass · Basics", "https://sass-lang.com/guide/"]],
  "Material UI": [
    [
      "Material UI · Getting started",
      "https://mui.com/material-ui/getting-started/",
    ],
  ],
  GitHub: [
    [
      "GitHub · Hello World",
      "https://docs.github.com/en/get-started/start-your-journey/hello-world",
    ],
  ],
  "VS Code": [
    [
      "VS Code · Basics",
      "https://code.visualstudio.com/docs/getstarted/getting-started",
    ],
  ],
  "Chrome DevTools": [
    ["Chrome · DevTools", "https://developer.chrome.com/docs/devtools/"],
  ],
  JSON: [
    ["MDN · JSON reference", mdn + "JavaScript/Reference/Global_Objects/JSON"],
  ],
  Axios: [["Axios · Examples", "https://axios-http.com/docs/example"]],
  "Fetch API": [["MDN · Using fetch", mdn + "API/Fetch_API/Using_Fetch"]],
  "Responsive Design": [
    ["web.dev · Learn responsive design", "https://web.dev/learn/design"],
  ],
  "DOM Manipulation": [
    ["MDN · DOM introduction", mdn + "API/Document_Object_Model/Introduction"],
  ],
  Debugging: [
    [
      "Chrome · Debug JavaScript",
      "https://developer.chrome.com/docs/devtools/javascript/",
    ],
  ],
  SEO: [
    [
      "Google · SEO starter guide",
      "https://developers.google.com/search/docs/fundamentals/seo-starter-guide",
    ],
  ],
  "Local Storage": [
    [
      "MDN · Web storage",
      mdn + "API/Web_Storage_API/Using_the_Web_Storage_API",
    ],
  ],
  Accessibility: [
    ["web.dev · Learn accessibility", "https://web.dev/learn/accessibility"],
  ],
  Figma: [
    [
      "Figma · Design basics",
      "https://www.figma.com/resource-library/design-basics/",
    ],
  ],
  Excel: [
    [
      "Microsoft · Excel help and learning",
      "https://support.microsoft.com/en-us/excel",
    ],
  ],
  Express: [
    ["Express · Routing", "https://expressjs.com/en/guide/routing.html"],
  ],
  "REST API": [
    [
      "Microsoft · RESTful API design",
      "https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design",
    ],
  ],
  "Power BI": [
    [
      "Microsoft · Power BI training",
      "https://learn.microsoft.com/en-us/training/powerplatform/power-bi/",
    ],
  ],
  Java: [["Java · Learn Java", "https://dev.java/learn/"]],
  "C++": [["LearnCpp · C++ lessons", "https://www.learncpp.com/"]],
  Angular: [["Angular · Tutorials", "https://angular.dev/tutorials"]],
  Linux: [
    [
      "Ubuntu · Command line for beginners",
      "https://ubuntu.com/tutorials/command-line-for-beginners",
    ],
  ],
  Kubernetes: [
    [
      "Kubernetes · Interactive basics",
      "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
    ],
  ],
  Tableau: [
    [
      "Tableau · Getting started",
      "https://help.tableau.com/current/guides/get-started-tutorial/en-us/get-started-tutorial-home.htm",
    ],
  ],
  "Data Analysis": [
    [
      "pandas · Introductory tutorials",
      "https://pandas.pydata.org/docs/getting_started/intro_tutorials/",
    ],
  ],
  "Data Structures": [
    ["VisuAlgo · Interactive structures", "https://visualgo.net/en"],
  ],
  Algorithms: [
    ["VisuAlgo · Visualize sorting", "https://visualgo.net/en/sorting"],
  ],
  Communication: [
    [
      "Google · Technical writing",
      "https://developers.google.com/tech-writing/overview",
    ],
  ],
  "Problem Solving": [
    [
      "HackerRank · Practice problems",
      "https://www.hackerrank.com/domains/algorithms",
    ],
  ],
  "Machine Learning": [
    [
      "Google · Machine learning crash course",
      "https://developers.google.com/machine-learning/crash-course",
    ],
  ],
};
export function materials(
  skill: string,
  catalog: Catalog = initial,
): Reading[] {
  const name = canonical(canonical(skill, catalog), initial);
  const key = Object.keys(guides).find(
    (k) => k.toLowerCase() === name.toLowerCase(),
  );
  return key
    ? guides[key]
    : [
        [
          "Find lessons on Microsoft Learn",
          "https://learn.microsoft.com/en-us/training/browse/?terms=" +
            encodeURIComponent(name),
        ],
        [
          "Search freeCodeCamp tutorials",
          "https://www.freecodecamp.org/news/search/?query=" +
            encodeURIComponent(name),
        ],
      ];
}

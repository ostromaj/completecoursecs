// Lesson list. Titles, weeks and goals show on the course map. Lesson text is in /lessons.
window.COURSE={
 "quarters": [
  {
   "n": 1,
   "title": "Data and spreadsheets",
   "blurb": "What data is, how to sum it up, and how charts help or mislead."
  },
  {
   "n": 2,
   "title": "Python",
   "blurb": "Write code that finishes an afternoon of spreadsheet work in a second."
  },
  {
   "n": 3,
   "title": "Statistics and stories",
   "blurb": "Chance, samples, better charts, and a look inside AI chatbots."
  },
  {
   "n": 4,
   "title": "Your capstone",
   "blurb": "One question you care about, answered with real data."
  }
 ],
 "lessons": [
  {
   "id": "1-1",
   "q": 1,
   "goals": [
    "Say in your own words what data science is",
    "Run code on this site and read the result",
    "Know where your work gets saved"
   ],
   "title": "Welcome to data science",
   "blurb": "See where the year is going, set up your tools, and make your first tiny discovery.",
   "weeks": 0.5,
   "was": 1.0,
   "cte": "C.1, E.1",
   "draft": "",
   "tasks": [
    "1-1a"
   ],
   "quiz": 3
  },
  {
   "id": "1-2",
   "q": 1,
   "goals": [
    "Explain how an observation becomes data",
    "Read a table using rows, columns and values",
    "Describe the six stages of the data life cycle"
   ],
   "title": "What is data?",
   "blurb": "Find the data hiding in an ordinary day and follow it through its life cycle.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "E.2, F.1, F.2",
   "draft": "10.DA.CVT.01, 10.IC.C.04",
   "tasks": [
    "1-2a"
   ],
   "quiz": 4
  },
  {
   "id": "1-3",
   "q": 1,
   "goals": [
    "Tell categorical data from numerical data",
    "Spot ordinal and time-series data",
    "Tell structured data from unstructured data"
   ],
   "title": "Types of data",
   "blurb": "Sort data into types, because the type decides which math and charts make sense.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "E.3, F.1",
   "draft": "10.DA.CVT.01",
   "tasks": [
    "1-3a"
   ],
   "quiz": 5
  },
  {
   "id": "1-4",
   "q": 1,
   "goals": [
    "Name cells and ranges",
    "Write formulas that use cell references",
    "Use SUM, AVERAGE, COUNT, MIN, MAX, COUNTIF and IF"
   ],
   "title": "Google Sheets basics",
   "blurb": "Use cells, ranges, formulas and functions to make a spreadsheet do the arithmetic.",
   "weeks": 1.5,
   "was": 1.5,
   "cte": "C.2, C.3, F.4",
   "draft": "10.DA.CVT.01, 10.AP.C.01",
   "tasks": [
    "1-4a",
    "1-4b",
    "1-4c"
   ],
   "quiz": 5
  },
  {
   "id": "1-5",
   "q": 1,
   "goals": [
    "Find the mean, median and mode by hand and in a spreadsheet",
    "Find the range, IQR and standard deviation",
    "Choose the right summary for skewed data"
   ],
   "title": "Center and spread",
   "blurb": "Sum up a whole column with a typical value and a sense of how much things vary.",
   "weeks": 1.5,
   "was": 1.5,
   "cte": "D.2, F.4",
   "draft": "10.DA.CVT.01",
   "tasks": [
    "1-5a",
    "1-5b"
   ],
   "quiz": 5
  },
  {
   "id": "1-6",
   "q": 1,
   "goals": [
    "Choose a bar, line, scatter or pie chart for a question",
    "Build charts in Google Sheets",
    "Spot and fix a misleading chart"
   ],
   "title": "Choosing and questioning charts",
   "blurb": "Match the chart to the question, and catch the tricks that make charts lie.",
   "weeks": 1.5,
   "was": 1.5,
   "cte": "E.6, F.5",
   "draft": "10.DA.CVT.01, 10.IC.C.02",
   "tasks": [
    "1-6a"
   ],
   "quiz": 4
  },
  {
   "id": "1-7",
   "q": 1,
   "goals": [
    "Explain how biased data leads to unfair results",
    "Describe privacy risks in large-scale data collection",
    "Use four questions to judge a data project"
   ],
   "title": "Ethics: who does data help or hurt?",
   "blurb": "Look at how facial recognition failed some faces, and learn four questions to ask of any dataset.",
   "weeks": 0.5,
   "was": 0.5,
   "cte": "C.4, C.5",
   "draft": "10.IC.C.02, 10.IC.SLE.02, 10.NI.C.04",
   "tasks": [
    "1-7a"
   ],
   "quiz": 3
  },
  {
   "id": "1-8",
   "q": 1,
   "goals": [
    "Apply the idea of least privilege",
    "Explain what encryption does",
    "Write a safety plan for a class dataset"
   ],
   "title": "Keeping data safe",
   "blurb": "Lock down data with access controls and learn how encryption scrambles a message.",
   "weeks": 0.5,
   "was": 0.0,
   "added": "yes",
   "cte": "F.6, C.4",
   "draft": "",
   "tasks": [
    "1-8a"
   ],
   "quiz": 3
  },
  {
   "id": "1-9",
   "q": 1,
   "goals": [
    "Ask and answer a question using a dataset",
    "Support a claim with a statistic and a chart",
    "Publish work to a GitHub portfolio"
   ],
   "title": "Project: the one-page data brief",
   "blurb": "Analyze a dataset in Google Sheets and explain it on a single page.",
   "weeks": 1.0,
   "was": 2.0,
   "project": "yes",
   "cte": "A.3, B.2, D.1, F.4, F.5",
   "draft": "10.DA.CVT.01, 10.IC.SI.01, 10.AP.PD.04, 10.IC.SLE.02",
   "tasks": [],
   "quiz": 2
  },
  {
   "id": "2-1",
   "q": 2,
   "goals": [
    "Run and edit cells in a notebook",
    "Store values in variables",
    "Tell text, whole numbers, decimals and True/False apart"
   ],
   "title": "First steps in Python",
   "blurb": "Store information in variables, print results, and get comfortable in a notebook.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "C.3, E.1",
   "tasks": [
    "2-1a",
    "2-1b"
   ],
   "quiz": 4
  },
  {
   "id": "2-2",
   "q": 2,
   "goals": [
    "Create a list and read items by position",
    "Slice a list",
    "See a list as one column of data"
   ],
   "title": "Lists",
   "blurb": "Store many values in order and pull out exactly the ones you want.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "C.3",
   "tasks": [
    "2-2a",
    "2-2b"
   ],
   "quiz": 4
  },
  {
   "id": "2-3",
   "q": 2,
   "goals": [
    "Compare values with operators",
    "Write if, elif and else",
    "Combine tests with and, or and not"
   ],
   "title": "Conditionals",
   "blurb": "Teach your code to make decisions with if, elif and else.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "A.4, C.3",
   "tasks": [
    "2-3a",
    "2-3b"
   ],
   "quiz": 4
  },
  {
   "id": "2-4",
   "q": 2,
   "goals": [
    "Use a for loop to visit every item in a list",
    "Count, total and filter by hand",
    "Know when a while loop fits"
   ],
   "title": "Loops",
   "blurb": "Repeat work hundreds of times without typing it hundreds of times.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "A.4, C.3",
   "tasks": [
    "2-4a",
    "2-4b"
   ],
   "quiz": 4
  },
  {
   "id": "2-5",
   "q": 2,
   "goals": [
    "Use built-in functions",
    "Write a function with parameters and a return value",
    "Explain the difference between print and return"
   ],
   "title": "Functions",
   "blurb": "Package useful steps under one name so you can reuse them.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "A.4, C.3",
   "tasks": [
    "2-5a",
    "2-5b"
   ],
   "quiz": 4
  },
  {
   "id": "2-6",
   "q": 2,
   "goals": [
    "Load a CSV file into a DataFrame",
    "Use head, shape, info and describe",
    "Explain how a DataFrame is like a sheet"
   ],
   "title": "DataFrames with Pandas",
   "blurb": "Load a whole table into Python and explore it like a spreadsheet with superpowers.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "C.3, E.1, F.4",
   "tasks": [
    "2-6a",
    "2-6b"
   ],
   "quiz": 4
  },
  {
   "id": "2-7",
   "q": 2,
   "goals": [
    "Select one or more columns",
    "Filter rows with a condition",
    "Combine conditions and use loc"
   ],
   "title": "Filtering and selecting",
   "blurb": "Ask precise questions by keeping only the rows and columns you need.",
   "weeks": 1.0,
   "was": 2.0,
   "cte": "F.3, F.4",
   "tasks": [
    "2-7a",
    "2-7b"
   ],
   "quiz": 4
  },
  {
   "id": "2-8",
   "q": 2,
   "goals": [
    "Explain what a database does that a spreadsheet can't",
    "Describe the steps in a data pipeline",
    "Write SELECT, WHERE, ORDER BY and GROUP BY queries"
   ],
   "title": "Databases, pipelines and a taste of SQL",
   "blurb": "See where big data lives, and ask a database your first questions.",
   "weeks": 1.0,
   "was": 0.0,
   "added": "yes",
   "cte": "E.2, F.2, F.3",
   "tasks": [
    "2-8a",
    "2-8b"
   ],
   "quiz": 4
  },
  {
   "id": "2-9",
   "q": 2,
   "goals": [
    "Repeat an earlier analysis with code",
    "Format writing with Markdown",
    "Publish a notebook to your portfolio"
   ],
   "title": "Project: from sheets to Python",
   "blurb": "Rebuild your Quarter 1 analysis in a notebook and explain it in Markdown.",
   "weeks": 1.0,
   "was": 2.0,
   "project": "yes",
   "cte": "A.3, B.2, D.1, F.4",
   "tasks": [],
   "quiz": 2
  },
  {
   "id": "3-1",
   "q": 3,
   "goals": [
    "Build and read a histogram",
    "Name symmetric, skewed and bimodal shapes",
    "Connect shape to the mean and median"
   ],
   "title": "Histograms and the shape of data",
   "blurb": "Learn to read a whole dataset at a glance by looking at its shape.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "D.2, F.4",
   "tasks": [
    "3-1a",
    "3-1b"
   ],
   "quiz": 4
  },
  {
   "id": "3-2",
   "q": 3,
   "goals": [
    "Simulate chance events in Python",
    "Explain the law of large numbers",
    "Judge whether a result is surprising"
   ],
   "title": "Probability by simulation",
   "blurb": "Flip ten thousand coins in a second and watch randomness settle down.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "D.2",
   "tasks": [
    "3-2a",
    "3-2b"
   ],
   "quiz": 4
  },
  {
   "id": "3-3",
   "q": 3,
   "goals": [
    "Tell a sample from a population",
    "Show how sample size changes accuracy",
    "Explain margin of error and sampling bias"
   ],
   "title": "Samples and polls",
   "blurb": "Find out why asking 1,000 people can tell you about millions, and when it can't.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "D.2, D.3, F.1",
   "tasks": [
    "3-3a",
    "3-3b"
   ],
   "quiz": 4
  },
  {
   "id": "3-4",
   "q": 3,
   "goals": [
    "Make line, bar, scatter and box plots in Python",
    "Read a five-number summary from a box plot",
    "Improve a chart's design and accessibility"
   ],
   "title": "Charts with Matplotlib",
   "blurb": "Rebuild your spreadsheet charts in code, then make them clear, honest and readable by everyone.",
   "weeks": 2.5,
   "was": 3.0,
   "cte": "C.3, F.5",
   "tasks": [
    "3-4a",
    "3-4b"
   ],
   "quiz": 5
  },
  {
   "id": "3-5",
   "q": 3,
   "goals": [
    "Find the question, evidence and claim in an article",
    "Tell a careful claim from an overreach",
    "Order charts so they tell a story"
   ],
   "title": "Telling stories with data",
   "blurb": "Read data journalism like a detective, then learn to build a claim people can trust.",
   "weeks": 1.0,
   "was": 1.0,
   "cte": "D.1, E.6",
   "tasks": [
    "3-5a"
   ],
   "quiz": 3
  },
  {
   "id": "3-6",
   "q": 3,
   "goals": [
    "Explain tokens, embeddings and attention in plain words",
    "Build a model that predicts the next word",
    "Use AI responsibly and know its limits"
   ],
   "title": "How a chatbot picks its next word",
   "blurb": "Build a tiny language model, then see what the giant ones add.",
   "weeks": 1.0,
   "was": 0.0,
   "added": "yes",
   "cte": "G.3, C.5, E.5",
   "tasks": [
    "3-6a"
   ],
   "quiz": 4
  },
  {
   "id": "3-7",
   "q": 3,
   "goals": [
    "Build three charts that depend on each other",
    "Write careful claims",
    "Make charts that everyone can read"
   ],
   "title": "Project: a three-chart story",
   "blurb": "Choose a topic you care about and tell its story with exactly three charts.",
   "weeks": 1.5,
   "was": 2.0,
   "project": "yes",
   "cte": "A.3, B.2, D.1, F.5",
   "tasks": [],
   "quiz": 2
  },
  {
   "id": "4-1",
   "q": 4,
   "goals": [
    "Explain what the capstone requires",
    "Use the rubric to judge a sample project",
    "List three topics you might explore"
   ],
   "title": "Meet your capstone",
   "blurb": "See the whole project, the rubric and the dataset menu before you choose a topic.",
   "weeks": 0.5,
   "was": 1.0,
   "project": "yes",
   "cte": "A.2, E.3",
   "tasks": [],
   "quiz": 2
  },
  {
   "id": "4-2",
   "q": 4,
   "goals": [
    "Tell an answerable question from an unanswerable one",
    "Narrow a topic step by step",
    "Write a project proposal"
   ],
   "title": "Asking a question data can answer",
   "blurb": "Turn a big, fuzzy interest into a question you can actually investigate.",
   "weeks": 1.0,
   "was": 1.0,
   "project": "yes",
   "cte": "D.3, E.3",
   "tasks": [],
   "quiz": 3
  },
  {
   "id": "4-3",
   "q": 4,
   "goals": [
    "Find and check a data source",
    "Fix missing, duplicate, inconsistent and impossible values",
    "Keep a cleaning log"
   ],
   "title": "Getting and cleaning your data",
   "blurb": "Download your dataset, fix its problems, and write down every choice you make.",
   "weeks": 1.0,
   "was": 1.0,
   "project": "yes",
   "cte": "E.4, F.1, F.3, F.7",
   "tasks": [
    "4-3a"
   ],
   "quiz": 4
  },
  {
   "id": "4-4",
   "q": 4,
   "goals": [
    "Follow a plan for exploratory data analysis",
    "Compare groups and relationships",
    "Choose the charts that support your final story"
   ],
   "title": "Exploring your data",
   "blurb": "Investigate your dataset one variable at a time, then in pairs, and follow the surprises.",
   "weeks": 2.0,
   "was": 2.0,
   "project": "yes",
   "cte": "F.4, F.5, E.6",
   "tasks": [
    "4-4a"
   ],
   "quiz": 3
  },
  {
   "id": "4-5",
   "q": 4,
   "goals": [
    "Tell supervised, unsupervised and reinforcement learning apart",
    "Train and test a simple model",
    "Explain why you test on data the model hasn't seen"
   ],
   "title": "A first look at machine learning",
   "blurb": "Meet three ways machines learn, and train your first model on real columns.",
   "weeks": 0.5,
   "was": 0.0,
   "added": "yes",
   "cte": "G.1, G.2, F.8",
   "tasks": [
    "4-5a"
   ],
   "quiz": 3
  },
  {
   "id": "4-6",
   "q": 4,
   "goals": [
    "Describe several data careers",
    "Prepare for an informational interview",
    "Draft a student résumé from your portfolio"
   ],
   "title": "Careers in data",
   "blurb": "Explore real jobs, talk with someone who does one, and start a résumé.",
   "weeks": 0.5,
   "was": 0.0,
   "added": "yes",
   "cte": "B.1, B.2, B.3, A.1, A.2",
   "tasks": [],
   "quiz": 3
  },
  {
   "id": "4-7",
   "q": 4,
   "goals": [
    "Organize a notebook as a story",
    "Write findings with evidence and limits",
    "Give and use specific feedback"
   ],
   "title": "Drafting your data story",
   "blurb": "Turn your findings into a clear written narrative and improve it with feedback.",
   "weeks": 1.0,
   "was": 1.5,
   "project": "yes",
   "cte": "A.3, D.1",
   "tasks": [],
   "quiz": 3
  },
  {
   "id": "4-8",
   "q": 4,
   "goals": [
    "Design slides that help rather than compete",
    "Rehearse with a timer",
    "Answer questions honestly, including \"I don't know\""
   ],
   "title": "Getting ready to present",
   "blurb": "Build slides that support you, practice out loud, and prepare for hard questions.",
   "weeks": 1.0,
   "was": 1.5,
   "project": "yes",
   "cte": "A.2, D.1, B.3",
   "tasks": [],
   "quiz": 3
  },
  {
   "id": "4-9",
   "q": 4,
   "goals": [
    "Present your capstone",
    "Publish a finished portfolio",
    "Reflect honestly on your growth"
   ],
   "title": "Present, publish and reflect",
   "blurb": "Share your work with a real audience, finish your portfolio, and look back on the year.",
   "weeks": 1.5,
   "was": 2.0,
   "project": "yes",
   "cte": "A.5, B.2, D.1",
   "tasks": [],
   "quiz": 3
  }
 ]
};

/** Short labels + key concepts per learning objective, for the roadmap page.
 *  Concepts are study cues drawn from the CTFL v4.0.1 syllabus; a concept that matches a syllabus keyword opens its definition. */
export interface Topic { label: string; points: string[] }

export const topics: Record<string, Topic> = {
  // ---- 1 Fundamentals ----
  "1.1.1": { label: "Test objectives", points: ["Prevent defects", "Verify requirements", "Validate", "Build confidence", "Provide information", "Reduce risk", "Comply with standards"] },
  "1.1.2": { label: "Testing vs debugging", points: ["Testing shows failures", "Debugging finds & fixes causes", "Confirmation testing", "Developers debug"] },
  "1.2.1": { label: "Why testing is necessary", points: ["Early defect detection", "Better quality", "Stakeholder view", "Fewer production failures", "Contractual & legal needs"] },
  "1.2.2": { label: "Testing & QA", points: ["Quality assurance", "Quality control", "Process-oriented vs product-oriented", "Lessons learned"] },
  "1.2.3": { label: "Error, defect, failure, root cause", points: ["Error (mistake)", "Defect", "Failure", "Root cause", "False positive", "False negative"] },
  "1.3.1": { label: "7 testing principles", points: ["Presence of defects", "Exhaustive testing impossible", "Early testing", "Defects cluster", "Tests wear out", "Context dependent", "Absence-of-defects fallacy"] },
  "1.4.1": { label: "Test activities & tasks", points: ["Test planning", "Test monitoring", "Test control", "Test analysis", "Test design", "Test implementation", "Test execution", "Test completion"] },
  "1.4.2": { label: "Test process in context", points: ["SDLC & methods", "Project constraints", "Product risks", "Business domain", "Organisational policies", "Test tools"] },
  "1.4.3": { label: "Testware", points: ["Test plan", "Test cases", "Test procedures", "Test data", "Test results", "Test completion report", "Defect reports"] },
  "1.4.4": { label: "Traceability", points: ["Test basis ↔ testware", "Coverage assessment", "Impact analysis", "Audit & governance", "Status reporting"] },
  "1.4.5": { label: "Roles in testing", points: ["Test management role", "Testing role", "One person, several roles"] },
  "1.5.1": { label: "Generic testing skills", points: ["Testing knowledge", "Thoroughness & curiosity", "Communication", "Analytical thinking", "Technical knowledge", "Domain knowledge"] },
  "1.5.2": { label: "Whole team approach", points: ["Everyone owns quality", "Collaboration", "Pairing", "Shared knowledge", "Transparency"] },
  "1.5.3": { label: "Independence of testing", points: ["Author bias", "Fresh perspective", "Isolation risk", "Degrees of independence"] },

  // ---- 2 SDLC ----
  "2.1.1": { label: "SDLC impact on testing", points: ["Sequential models (waterfall, V-model)", "Iterative / incremental", "Agile", "Test activities per model"] },
  "2.1.2": { label: "Good practices in any SDLC", points: ["Test for every dev activity", "Each level has own objectives", "Test analysis early", "Review drafts early"] },
  "2.1.3": { label: "Test-first approaches", points: ["TDD", "ATDD", "BDD", "Given / When / Then"] },
  "2.1.4": { label: "DevOps & testing", points: ["CI / CD", "Automated regression", "Fast feedback", "Shift-left", "Monitoring in production"] },
  "2.1.5": { label: "Shift left", points: ["Early reviews", "Static analysis", "Early test design", "Continuous integration"] },
  "2.1.6": { label: "Retrospectives", points: ["What went well", "What to improve", "Action items", "Test process improvement"] },
  "2.2.1": { label: "Test levels", points: ["Component testing", "Component integration testing", "System testing", "System integration testing", "Acceptance testing"] },
  "2.2.2": { label: "Test types", points: ["Functional testing", "Non-functional testing", "Black-box testing", "White-box testing", "ISO 25010 characteristics"] },
  "2.2.3": { label: "Confirmation vs regression", points: ["Confirmation testing", "Regression testing", "Automate regression", "Impact analysis"] },
  "2.3.1": { label: "Maintenance testing", points: ["Modification", "Migration", "Retirement", "Impact analysis", "Triggers"] },

  // ---- 3 Static testing ----
  "3.1.1": { label: "Work products for static testing", points: ["Specifications", "User stories", "Source code", "Test plans", "Contracts", "Web pages"] },
  "3.1.2": { label: "Value of static testing", points: ["Early defect detection", "Cheaper fixes", "Find what dynamic can't", "Improve communication"] },
  "3.1.3": { label: "Static vs dynamic testing", points: ["Static testing", "Dynamic testing", "Static analysis", "Different defect types", "Complementary"] },
  "3.2.1": { label: "Early stakeholder feedback", points: ["Misunderstandings caught early", "Less rework", "Quality of requirements", "Frequent small feedback"] },
  "3.2.2": { label: "Review process", points: ["Planning", "Review initiation", "Individual review", "Communication & analysis", "Fixing & reporting"] },
  "3.2.3": { label: "Review roles", points: ["Manager", "Author", "Moderator / facilitator", "Scribe", "Reviewer", "Review leader"] },
  "3.2.4": { label: "Review types", points: ["Informal review", "Walkthrough", "Technical review", "Inspection", "Formal review"] },
  "3.2.5": { label: "Review success factors", points: ["Clear objectives", "Right review type", "Small chunks", "Management support", "Trust & no blame"] },

  // ---- 4 Techniques ----
  "4.1.1": { label: "Technique categories", points: ["Black-box test technique", "White-box test technique", "Experience-based test technique", "Test technique"] },
  "4.2.1": { label: "Equivalence partitioning", points: ["Equivalence partitioning", "Valid & invalid partitions", "Each-choice coverage", "Coverage item"] },
  "4.2.2": { label: "Boundary value analysis", points: ["Boundary value analysis", "2-value BVA", "3-value BVA", "Ordered partitions"] },
  "4.2.3": { label: "Decision table testing", points: ["Decision table testing", "Conditions & actions", "Limited-entry table", "Collapsing columns", "Rule coverage"] },
  "4.2.4": { label: "State transition testing", points: ["State transition testing", "States, events, transitions", "All states coverage", "Valid transitions coverage", "All transitions coverage"] },
  "4.3.1": { label: "Statement testing", points: ["Statement coverage", "Executable statements", "Coverage %"] },
  "4.3.2": { label: "Branch testing", points: ["Branch coverage", "Decision outcomes", "Subsumes statement coverage"] },
  "4.3.3": { label: "Value of white-box testing", points: ["Looks at the implementation", "Finds missing logic", "Measures coverage", "Static + dynamic use"] },
  "4.4.1": { label: "Error guessing", points: ["Error guessing", "Fault attacks", "Past defects", "Experience & knowledge"] },
  "4.4.2": { label: "Exploratory testing", points: ["Exploratory testing", "Test charter", "Session-based", "Time-boxed", "Learn while testing"] },
  "4.4.3": { label: "Checklist-based testing", points: ["Checklist-based testing", "Derive from experience", "High-level items", "Keep checklists updated"] },
  "4.5.1": { label: "Collaborative user stories", points: ["3 Cs: Card, Conversation, Confirmation", "INVEST", "Testers join refinement"] },
  "4.5.2": { label: "Acceptance criteria", points: ["Acceptance criteria", "Scenario-oriented (Given/When/Then)", "Rule-oriented", "Other formats"] },
  "4.5.3": { label: "ATDD", points: ["Acceptance test-driven development", "Specification workshop", "Write tests first", "Examples & rules"] },

  // ---- 5 Managing ----
  "5.1.1": { label: "Test plan", points: ["Test plan", "Context & scope", "Assumptions & constraints", "Stakeholders", "Communication", "Risk register", "Schedule & budget"] },
  "5.1.2": { label: "Iteration & release planning", points: ["User story testability", "Acceptance criteria", "Task breakdown", "Test effort estimates"] },
  "5.1.3": { label: "Entry & exit criteria", points: ["Entry criteria", "Exit criteria", "Definition of Ready", "Definition of Done"] },
  "5.1.4": { label: "Estimation techniques", points: ["Ratio-based", "Extrapolation", "Wideband Delphi", "Three-point estimation"] },
  "5.1.5": { label: "Test case prioritization", points: ["Risk-based", "Coverage-based", "Requirements-based", "Dependencies"] },
  "5.1.6": { label: "Test pyramid", points: ["Test pyramid", "Unit at the base", "Service / API layer", "UI at the top", "Speed vs cost"] },
  "5.1.7": { label: "Testing quadrants", points: ["Testing quadrants", "Q1 technology-facing, supports team", "Q2 business-facing, supports team", "Q3 business-facing, critiques product", "Q4 technology-facing, critiques product"] },
  "5.2.1": { label: "Risk likelihood & impact", points: ["Risk", "Risk level", "Likelihood", "Impact", "Risk assessment"] },
  "5.2.2": { label: "Project vs product risks", points: ["Project risk", "Product risk", "Organisational issues", "Technical issues", "Supplier issues"] },
  "5.2.3": { label: "Product risk analysis", points: ["Risk analysis", "Risk identification", "Risk assessment", "Test scope & thoroughness"] },
  "5.2.4": { label: "Product risk control", points: ["Risk control", "Risk mitigation", "Risk monitoring", "Risk-based testing", "Choose techniques & levels"] },
  "5.3.1": { label: "Test metrics", points: ["Project progress", "Test progress", "Product quality", "Defect metrics", "Coverage metrics", "Cost metrics"] },
  "5.3.2": { label: "Test reports", points: ["Test progress report", "Test completion report", "Audience", "Content", "Purpose"] },
  "5.3.3": { label: "Communicating test status", points: ["Verbal", "Dashboards", "Documents", "Choose by context"] },
  "5.4.1": { label: "Configuration management", points: ["Version control", "Identify test items & testware", "Traceability", "Reproducible builds"] },
  "5.5.1": { label: "Defect report", points: ["Defect report", "Defect management", "Identifier & title", "Steps to reproduce", "Expected vs actual", "Severity & priority"] },

  // ---- 6 Tools ----
  "6.1.1": { label: "Types of test tools", points: ["Management tools", "Static testing tools", "Design & implementation tools", "Execution & coverage tools", "Non-functional tools", "DevOps tools", "Collaboration tools"] },
  "6.2.1": { label: "Test automation: benefits & risks", points: ["Test automation", "Less repetitive work", "Greater consistency", "Unrealistic expectations", "Maintenance effort", "Tool dependency"] },
};

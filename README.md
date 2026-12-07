# Akari student portal
A responsive, dependency-free academic prototype. All organisations and opportunities are illustrative. No real applications are sent. Student profile, saved roles, submitted application details and guide progress are stored locally in the browser. Do not enter sensitive or real applicant information for the demonstration. The CV file is never uploaded; only its name is saved.

## Run locally
Open index.html in a browser, or use `python3 -m http.server 8000` and visit http://localhost:8000.

## Deploy on Vercel
1. Extract this ZIP and create a GitHub repository named akari-student-portal.
2. Upload index.html, style.css, app.js and this README to the repository root.
3. In Vercel select Add New > Project, import the repository, choose framework preset Other. Leave build command empty and use the repository root as the output directory (or leave the default if it serves the root).
4. Deploy and open the URL Vercel assigns.

## Demo sequence
Home > For you > My profile (change career field or skills) > For you (observe ranking change) > Explore (filter) > View details > Save > Apply (complete form) > My applications > Deadline tracker > Career guidance (complete a guide).

## Database mapping
Profile corresponds to student and student_profile; opportunity categories and career interests represent pathway; the matching calculation represents recommendation. The application tracker and guidance resources model the remaining student-facing workflows. This prototype does not connect to the existing SQL or MongoDB databases. A real deployment would need authenticated server-side APIs and persistent database storage. No administrator analytics is included in this student-facing version.

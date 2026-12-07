# Coach Studio: benchmark and release priorities

## What to borrow, not copy

- [ABC Trainerize's workout builder and master library](https://help.trainerize.com/hc/en-us/articles/208689086-How-to-Create-a-Workout-in-the-Master-Workout-Library): a saved workout is reusable. Coaches can begin with exercises or a structure, but should not need to visit several menus before writing. [Trainerize reports 400,000 trainers/coaches and 1.6 million clients](https://www.trainerize.com/about/); these are company figures, not an independently verified active-user ranking.
- [TrainingPeaks plan creation](https://help.trainingpeaks.com/hc/en-us/articles/204072514-How-to-create-a-new-Training-Plan-Coaches-only): calendar first, add from a library, enter directly, or copy from another day. MZActive already supports the calendar, the private draft, a library and week copying. Prioritize quicker use on a phone over reproducing a desktop drag-and-drop interface.
- [Trainerize AI Workout Builder](https://help.trainerize.com/hc/en-us/articles/45565151151508-Using-the-AI-Workout-Builder): assistance belongs where coaches build. In this release Isak is a local, bilingual starter with editable headings and no training prescription. No athlete data is transmitted and the coach writes the load, pace or recovery. Keep the free-form editor available.

## Ship in workflow order

1. **Profile → workout:** stable profile updates (#221), direct access to photo editing, a prominent workout-start option, and recoverable save errors. Use a 390 px viewport and both Arabic RTL and English. Never interpret “saved” as “sent.”
2. **Workout → athlete:** remove the redundant phone requirement for an existing confirmed connection, deliberately releasing and validating #213 separately. Preserve connection consent, explicit coach review, retry protection, and published athlete results. Review published sessions and verify what the athlete actually receives, rather than just clicking Send.
3. **Trust and retention:** validate cross-device draft persistence (separate from account-backed templates); prioritize time saved per week, coaching feedback, and successful delivery. Measure before adding more features.

Pilot target, not current measurement: three coaches can create a session from a phone without instruction in under 60 seconds, then find it after reload; verify the draft is not sent and the correct connected athlete receives it only after confirmation. Record actual time and where each coach hesitates. Do not use live athlete contacts in tests.

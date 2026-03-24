# Better Political Compass

Simple static site that implements a 100-question political compass test using `questions.json`.

How to use

- Serve the folder with a static server (recommended) e.g.:

```bash
# python 3
python -m http.server 8000
# then open http://localhost:8000/
```

- Click "Start the Test" and answer the 100 statements.
- At the end, you'll see your Economic and Social scores and a plotted point.
- Visit "Create Custom Chart" to add named points and visualize them.

Notes

- Scoring uses each question's `direction` field and answer scale (-2..2). The axis score = (sum of (answer * direction) for axis) / 10 to map into -10..10.
- The site uses vanilla CSS and JS. No build step required.
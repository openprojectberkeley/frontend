# Open Project

The Open Project website created with React.

Make sure to npm install!

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm run deploy`

Runs react-snap (build react site statically) then deploys build to gh-pages branch, updates the official openprojectberkeley.com site.

### `npm run deploy:ocf`

Builds the site without source maps and uploads it to the OCF group account's `public_html` over SSH, for hosting at a berkeley.edu address:

```bash
OCF_USER=<group account name> npm run deploy:ocf
```

Add `DRY_RUN=1` to see what would change first. `public/.htaccess` is the server's settings there (the 404 page and caching). The site's address lives in `.env`: change `REACT_APP_SITE_URL` when the site moves, and rebuild.

# SCD-External-Axis-Codebase-V2

Project creation steps
1. npm create vite@latest . -- --template vanilla
2. npm install
3. npm install firebase
4. npm install -g firebase-tools
5. npx firebase login
6. npx firebase init

NB. press h + "enter" to see help functions for managing the dev server

WHen going through firebase init :

1. Choose hosting and firestore only.
2. select exiting proect
3. keep firestore rules and index as default
4. For public directory enter "dist"

Running server functions:

1. npm run dev (This starts a dev server for preview)
2. npm run build (This builds the modules and files to be served by firebase when deployed)
3. npx firebase deploy 
4. npx firebase emaulators:start


firebase functions:

1. npx firebase deploy --only firestore:rules  (This is used to change the rules on firestore for our project/ application)
2. npx firebase deploy --only hosting (This is used to create/ deploy the build for hosting on firebase)

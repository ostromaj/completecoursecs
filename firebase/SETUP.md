# Turning on class saving (Firebase)

This adds Google sign-in, class codes and a live teacher dashboard to CompleteCourseCS.
Without it, the site still works: students' work stays in their browser, and teachers can
use the Google Sheet gradebook from the Teachers page.

It takes about 15 minutes, and you need a Google account. A district or school account is best,
so student data stays under the district.

## 1. Create the project

1. Go to <https://console.firebase.google.com> and choose **Create a project**.
2. Name it something like `completecoursecs`. You can turn off Google Analytics.
3. Leave it on the free **Spark** plan. You don't need a card.

## 2. Add a web app and copy its settings

1. On the project home page, click the **web** icon (`</>`) to add an app. Any nickname is fine.
   Don't tick Firebase Hosting, since the site is on GitHub Pages.
2. Firebase shows a block of code with `firebaseConfig`. Copy these four values into
   **`firebase-config.js`** at the top of this repository:

```js
window.CCS_FIREBASE = {
  apiKey: 'AIza…',
  authDomain: 'completecoursecs.firebaseapp.com',
  projectId: 'completecoursecs',
  appId: '1:…:web:…'
};
```

These values are not secret. They only say which project to talk to. The security rules
in step 5 are what protect the data.

## 3. Turn on Google sign-in

1. In the left menu, open **Build → Authentication** and click **Get started**.
2. On **Sign-in method**, choose **Google**, switch it on, pick a support email and save.
3. Open **Settings → Authorized domains** and click **Add domain**. Add `ostromaj.github.io`
   (or whatever domain the site is served from).

## 4. Create the database

1. Open **Build → Firestore Database** and click **Create database**.
2. Pick a US location (for example `nam5` or `us-east4`). This can't be changed later.
3. Start in **production mode**.

## 5. Paste in the security rules

1. In Firestore, open the **Rules** tab.
2. Delete what's there, paste the whole of **`firebase/firestore.rules`** from this repository,
   and click **Publish**.

The rules make sure:

- only signed-in users with a verified Google email can use the database
- students can only join a class with its current code, and only write their own progress
- only the class's teacher can see its students, scores, minutes and written answers
- nobody can list all the class codes

**Optional, recommended:** to allow only MCPS accounts, open `firestore.rules`, find the
`allowedUser()` function, and follow the comment there to require an `@mcpsmd.net` or
`@mcpsmd.org` email. Then publish again.

## 6. Publish and test

1. Commit the updated `firebase-config.js` to GitHub. Pages updates in a minute or two.
2. Open the site and go to **Teachers → Teacher dashboard**. Sign in, make a class, and note
   the 6-character code.
3. In a private window, sign in as a test student, go to **Progress**, and type the code.
   Do one task, then click **Save now**.
4. The student should appear on your dashboard within a few seconds, without reloading.

## How students use it

- Give them the code, the join link (**Copy join link**), or put the code full screen.
- They sign in once on **Progress**. After that their work saves every couple of minutes and
  when they leave a page, and it follows them to any device.
- If a code gets shared outside the class, click **New code**. The old one stops working and
  students who already joined stay in.

## Exporting grades

**Download CSV** on the dashboard gives one row per student and one column per lesson,
in Scores or Minutes, for the whole year or one quarter. Open it in Excel or Google Sheets,
then copy the columns you need into Synergy or Canvas.

## Free plan limits

The free plan allows 20,000 database writes and 50,000 reads a day. Each save is 2 writes.
A teacher with about 150 students working every day uses roughly 6,000 to 7,000 writes a day,
so one or two teachers fit comfortably. For a whole department or district, move the project to
the pay-as-you-go **Blaze** plan. Extra usage at that size typically costs a few dollars a month,
and you can set a budget alert in the Google Cloud console.

## Testing locally (for whoever maintains the site)

The `firebase/` folder has `firebase.json` for the local emulators. With Node and Java 21+:

```
npx firebase-tools@14 emulators:start --only firestore,auth --project demo-ccs
```

Then set `emulator: true` in a local copy of `firebase-config.js`.

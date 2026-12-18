# Turning on class saving (Firebase)

This adds class codes and a live teacher dashboard to CompleteCourseCS.

- **Students** type the class code and their first and last name. No account and no email.
  Their browser remembers the class after that.
- **Teachers** sign in to the dashboard with an email and password.

Without this, the site still works: students' work stays in their browser, and teachers can use
the Google Sheet gradebook from the Teachers page.

Setup takes about 10 minutes on a laptop. The Firebase console is hard to use on a phone.

## 1. Create the project

1. Go to <https://console.firebase.google.com> and sign in with any Google account.
   A school account is best, so student data stays under the district.
2. Click **Create a project** (it may say *Create a Firebase project*). Name it `completecoursecs`.
3. Turn Google Analytics off, then finish. It starts on the free **Spark** plan, with no card needed.

## 2. Add a web app and copy its settings

1. On the project home page, click the web icon (`</>`). Any nickname is fine.
   Leave Firebase Hosting unchecked, then click **Register app**.
2. Firebase shows a block of code with `firebaseConfig`. Copy four values from it:
   `apiKey`, `authDomain`, `projectId` and `appId`. Ignore the npm instructions and click
   **Continue to console**.

## 3. Turn on the two sign-in types

1. Open **Build → Authentication** and click **Get started**.
2. On **Sign-in method**, choose **Email/Password**. Switch on the first switch only
   (not "Email link"), then **Save**.
3. Click **Add new provider**, choose **Anonymous**, switch it on, and **Save**.
   This is how students save work without an account.

## 4. Create the database

1. Open **Build → Firestore Database** and click **Create database**.
2. If it asks for an edition, pick **Standard**.
3. Pick a US location, such as `nam5 (United States)`. This can't be changed later.
4. Choose **Start in production mode**, then **Create**.

## 5. Paste in the security rules

1. In Firestore, open the **Rules** tab and delete everything in it.
2. Paste the whole of **`firebase/firestore.rules`** from this repository and click **Publish**.

The rules make sure that:

- only a teacher (email and password) can make classes, and only sees their own
- students can join only with a class's current code, and only write their own work
- students can't see each other's work, and nobody can list the class codes

**Optional: your district's teachers only.** As it stands, anyone could make a teacher account, but they'd
only see classes they made. To allow only your district's staff emails, follow the comment above
`teacher()` in the rules, then publish again. Teachers then have to click the link in the
email Firebase sends when they create their account.

## 6. Put the settings on the site

On GitHub, open **`firebase-config.js`**, click the pencil icon, and paste each value between
its quotes:

```js
window.CCS_FIREBASE = {
  apiKey: 'AIza…',
  authDomain: 'completecoursecs.firebaseapp.com',
  projectId: 'completecoursecs',
  appId: '1:…:web:…'
};
```

Click **Commit changes**. These values aren't secret. They only say which project to use.
The rules in step 5 are what protect the data.

## 7. Test it

1. Wait about 2 minutes, then open the site with `?fresh=1` at the end of the address.
2. Go to **Teachers → Open the dashboard**. Type your email and a password, then click
   **Create teacher account**. Make a class.
3. In a private or incognito window, open the **Copy join link** link (it goes to the front page), type a name, and click
   **Join class**. Do one task on a lesson, then click **Save now** on the Progress page.
4. The student should appear on your dashboard within a few seconds, without reloading.

## How students use it

- Give them the join link, or put the code up with **Show code full screen**. They type the
  code and their first and last name in the **Join your class** box on the front page (or on the **Progress** page).
- Their work saves every couple of minutes and when they leave a page.
- On a different computer, they join again with the same code and the same name. The dashboard
  combines rows with the same name, adding up minutes and keeping their best scores.
- There are no passwords, so anyone with the code could type a classmate's name. If a code
  gets out, click **New code**. Students already in the class stay in.
- Clearing the browser's data, or **Erase everything** on the Progress page, disconnects that
  browser. The student just joins again.

## Exporting grades

**Download CSV** gives one row per student and one column per lesson, in Scores or Minutes,
for the whole year or one quarter. Open it in Excel or Google Sheets, then copy the columns
into Synergy or Canvas.

## Free plan limits

The free plan allows 20,000 database writes and 50,000 reads a day. Each save is 1 write.
A teacher with about 150 students working every day uses roughly 3,000 to 4,000 writes,
so about five teachers fit. For a whole department or district, move to the pay-as-you-go
**Blaze** plan, which should cost a few dollars a month at that size. You can set a budget
alert in the Google Cloud console.

## Testing locally (for whoever maintains the site)

The `firebase/` folder has `firebase.json` for the local emulators. With Node and Java 21+:

```
npx firebase-tools@14 emulators:start --only firestore,auth --project demo-ccs
```

Then set `emulator: true` in a local copy of `firebase-config.js`.

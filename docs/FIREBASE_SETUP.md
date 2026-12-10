# Turn on login and the cloud database

The project uses Firebase (free "Spark" plan). It gives two separate databases:

| Data | Stored in |
|---|---|
| Logins: email and password | Firebase **Authentication** |
| Saved locations and their weather figures | **Cloud Firestore** |

Passwords are handled by Firebase and never reach this project's server.

## Steps (about 5 minutes)

1. Go to https://console.firebase.google.com and click **Create a project**. Google Analytics is not needed.
2. On the project page, click the web icon **</>**, give the app a name and click **Register app**.
3. Firebase shows a `firebaseConfig` block. Copy `apiKey`, `authDomain`, `projectId` and `appId` into `js/firebase-config.js`.
4. **Build → Authentication → Get started → Sign-in method.** Enable **Email/Password** and save.
5. **Build → Firestore Database → Create database.** Pick a location near you (for India: `asia-south1`) and start in **production mode**.
6. Open the **Rules** tab, replace everything with the contents of `firestore.rules`, and click **Publish**.
7. Run `python3 server/server.py` and open http://localhost:8000. You will be sent to the sign-in page.

## Notes

- A device is remembered for 10 days after the password was last entered. Signing out within that
  time shows a one-click **Continue** button. On a shared computer, use **Use a different account**
  after signing out, which forgets the account. The length is `Cloud.remember.days` in `js/auth/firebase.js`.

- The login screen protects the page and each user's saved data. The weather endpoints on the
  Python server stay open, since they only return public weather.

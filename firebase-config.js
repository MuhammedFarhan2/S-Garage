const firebaseConfig = {
  apiKey: 'AIzaSyADACmAwvvuQSZm3cnLhQgUfeEJTtwK1gU',
  authDomain: 'sgarage-ekm.firebaseapp.com',
  databaseURL: 'https://sgarage-ekm-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'sgarage-ekm',
  storageBucket: 'sgarage-ekm.firebasestorage.app',
  messagingSenderId: '457242907043',
  appId: '1:457242907043:web:633c9ae969f7b950d98a16',
}

if (firebaseConfig.apiKey && firebaseConfig.projectId) {
  firebase.initializeApp(firebaseConfig)
  window.db = firebase.firestore()
  window.auth = firebase.auth()
} else {
  console.warn('Firebase config is not set.')
}
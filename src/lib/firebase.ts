import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const signOutFirebase = () => signOut(auth);

export function formatAuthErrorMessage(error: unknown, isAr = true): string {
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'your-domain';
      return isAr
        ? `دخول Google مقيد حالياً لأن الرابط المؤقت (${host}) غير مضاف في Firebase. للدخول الدائم لجميع المستخدمين، أضف فقط دومين موقعك النهائي الثابت مرة واحدة في Firebase Authorized domains، أو سجّل الدخول بالبريد وكلمة المرور أدناه مباشرة على أي رابط.`
        : `Google sign-in is blocked on this temporary host (${host}). Add your single fixed production domain once in Firebase Authorized domains, or sign in with Email & Password below on any link.`;
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return isAr ? 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.' : 'Sign-in window was closed before completion.';
    }
    if (msg.includes('auth/cancelled-popup-request')) {
      return isAr ? 'تم إلغاء طلب تسجيل الدخول.' : 'Sign-in request was cancelled.';
    }
    if (msg.includes('auth/network-request-failed')) {
      return isAr ? 'تعذر الاتصال بالخادم، تحقق من اتصال الإنترنت.' : 'Network error, please check your connection.';
    }
    return error.message;
  }
  return isAr ? 'حدث خطأ أثناء المصادقة' : 'An authentication error occurred';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore connection check: client is offline.');
    }
    return false;
  }
}

import { screenshotEmpire } from '../../src/guide/demo-empire';
import { encodeAppState, STORAGE_KEY } from '../../src/storage';

localStorage.clear();
localStorage.setItem(STORAGE_KEY, JSON.stringify(encodeAppState(screenshotEmpire())));
location.replace('/');

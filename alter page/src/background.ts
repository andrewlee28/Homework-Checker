/// <reference types="chrome"/>
import { Course, addChecked, removeChecked, parseBackup, mergeCourses } from './checked';

const VERSION='6.3.1 (ELIJAH)';

chrome.runtime.onInstalled.addListener(async ()=>{
    //one-time migration: data used to live in storage.sync (8 KB per-item cap). Copy it over before defaults fill in, or updating users lose every check
    const local=await chrome.storage.local.get(['courses', 'settings']);
    if (local.courses===undefined && local.settings===undefined) {
        const synced=await chrome.storage.sync.get(['courses', 'settings']);
        if (synced.courses!==undefined || synced.settings!==undefined)
            await chrome.storage.local.set(synced);
    }

    chrome.storage.local.get('settings')
        .then(({ settings })=>{
            const defaultSettings={
                showCheckmarks: 'always', //'onHover' | 'always'
                betaEnabled: false, //shows beta features
                overdueHidden: false, //when true, overdue assignments list is collapsed
                recentlyCompletedHidden: false
            };

            if (settings === undefined)
                settings = {};

            for (const key in defaultSettings) //set 
                if (settings[key]===undefined)
                    settings[key]=defaultSettings[key];

            chrome.storage.local.set({
                version: VERSION, //for debugging and backwards compatibility perhaps in the future
                settings
            });
        });
    
    chrome.storage.local.get('courses')
        .then(({ courses })=>{
            if (!Array.isArray(courses)) {
                chrome.storage.local.set({
                    courses: []
                });
            }
        });

    inspectData();

    function inspectData() {
        setInterval(()=>{ //see data
            chrome.storage.local.get(null, (data)=>{
                console.log('<hw>', data);
            })
        }, 3000);
    }
});

//Every change to `courses` goes through this queue, one at a time, against the latest stored copy.
//Tabs used to send their whole (stale) list, so a second Schoology tab overwrote the first tab's checks.
let pendingWrites: Promise<void>=Promise.resolve();
function changeCourses(change: (courses: Course[])=>Course[]): Promise<void> {
    pendingWrites=pendingWrites
        .then(async ()=>{
            const { courses=[] }=await chrome.storage.local.get('courses');
            await chrome.storage.local.set({ courses: change(courses) });
        })
        .catch(err=>{ //a failed save used to look like a successful check until refresh
            console.error('<hw>', 'Save failed:', err);
            throw err;
        });
    const result=pendingWrites;
    pendingWrites=pendingWrites.catch(()=>{}); //one failure must not jam every later write
    return result;
}

//also onMessage in SchoologyPage.js
chrome.runtime.onMessage.addListener((message, sender, sendRes)=>{
    console.log('<hw>', {message, sender})
    const isAsgmtMsg=typeof message.course==='string' && typeof message.name==='string'
        && (message.id===null || typeof message.id==='string');

    if (message.run==='check asgmt' && isAsgmtMsg)
        changeCourses(courses=>addChecked(courses, message.course, message.name, message.id));
    else if (message.run==='uncheck asgmt' && isAsgmtMsg)
        changeCourses(courses=>removeChecked(courses, message.course, message.name, message.id));
    else if (message.run==='import backup') {
        let imported: Course[];
        try {
            imported=parseBackup(message.data);
        } catch (err) {
            sendRes({ ok: false, error: (err as Error).message });
            return;
        }
        changeCourses(courses=>mergeCourses(courses, imported))
            .then(()=>sendRes({ ok: true, courses: imported.length }))
            .catch(err=>sendRes({ ok: false, error: `Could not save: ${err?.message ?? err}` }));
    }
    return true;
});


// chrome.runtime.onUpdateAvailable.addListener(details=>{ //update extension and let know updated
//     console.log('<hw>', {details});
//     chrome.tabs.create({ //create new tab
//         url: 'onboarding/updated.html'
//     });
//     chrome.runtime.reload();
// });


/*
Schema:
{
    settings: {...},
    courses: [
        { //course
            name: 'English II: ENG II - B1',
            noSpacesName: 'EnglishII:ENGII-B1', //for different calendar & home course names
            checked: ['read macbeth', {name: 'study for grammar quiz', id: '/assignment/123456'}], //asgmts; see src/checked.ts
        }
    ]
}
*/
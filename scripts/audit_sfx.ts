
import fs from 'fs';
import path from 'path';

// Adjust path to point to the correct location of sfxData.json
// relative to where this script will be run (episode root)
const SFX_DATA_PATH = path.join(process.cwd(), 'src/lib/audio/data/sfxData.json');
const PUBLIC_SFX_PATH = path.join(process.cwd(), 'public/sfx');

interface SFXEntry {
    id: string;
    category: string;
    filename: string;
}

function auditSFX() {
    console.log('Starting SFX Audit...');

    if (!fs.existsSync(SFX_DATA_PATH)) {
        console.error(`Error: SFX Data file not found at ${SFX_DATA_PATH}`);
        return;
    }

    const rawData = fs.readFileSync(SFX_DATA_PATH, 'utf-8');
    const sfxList: SFXEntry[] = JSON.parse(rawData);

    console.log(`Found ${sfxList.length} entries in sfxData.json`);

    const missingFiles: string[] = [];
    const foundFiles: string[] = [];

    sfxList.forEach(sfx => {
        const expectedPath = path.join(PUBLIC_SFX_PATH, sfx.category, sfx.filename);
        if (fs.existsSync(expectedPath)) {
            foundFiles.push(expectedPath);
        } else {
            missingFiles.push(`${sfx.category}/${sfx.filename}`);
        }
    });

    console.log('\nAudit Results:');
    console.log(`Total Expected: ${sfxList.length}`);
    console.log(`Found: ${foundFiles.length}`);
    console.log(`Missing: ${missingFiles.length}`);

    if (missingFiles.length > 0) {
        console.log('\nMissing Files:');
        missingFiles.forEach(f => console.log(`- ${f}`));
    } else {
        console.log('\nAll files present!');
    }
}

auditSFX();

#!/usr/bin/env node
/**
 * SFX Library Helper Script
 * 
 * Usage:
 *   npx tsx scripts/sfx-library-helper.ts list        # List all SFX with file status
 *   npx tsx scripts/sfx-library-helper.ts missing     # List missing files only
 *   npx tsx scripts/sfx-library-helper.ts generate    # Generate Freesound search links
 */

import fs from 'fs';
import path from 'path';

// Load SFX data from JSON
const dataPath = path.join(process.cwd(), 'src/lib/audio/data/sfxData.json');

interface SfxEntry {
    id: string;
    name: string;
    nameEn?: string;
    category: string;
    filename: string;
}

let SFX_LIBRARY: SfxEntry[] = [];

try {
    SFX_LIBRARY = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
} catch (err) {
    console.error('❌ Failed to load sfxData.json:', err);
    process.exit(1);
}

const SFX_DIR = path.join(process.cwd(), 'public/sfx');
const MUSIC_DIR = path.join(process.cwd(), 'public/music');

function fileExists(filename: string): boolean {
    return fs.existsSync(path.join(SFX_DIR, filename)) ||
        fs.existsSync(path.join(MUSIC_DIR, filename));
}

function listAll(): void {
    console.log('\n📦 SFX Library Status\n');
    console.log('='.repeat(60));

    let found = 0, missing = 0;

    for (const sfx of SFX_LIBRARY) {
        const exists = fileExists(sfx.filename);
        console.log(`${exists ? '✅' : '❌'} ${sfx.filename.padEnd(30)} ${sfx.name}`);
        exists ? found++ : missing++;
    }

    console.log('='.repeat(60));
    console.log(`\n总计: ${found} 已有, ${missing} 缺失 (共 ${SFX_LIBRARY.length} 条)\n`);
}

function listMissing(): void {
    console.log('\n❌ Missing SFX Files\n');

    const missing = SFX_LIBRARY.filter(sfx => !fileExists(sfx.filename));

    if (missing.length === 0) {
        console.log('🎉 所有音效文件都已就位！');
        return;
    }

    for (const sfx of missing) {
        console.log(`• ${sfx.filename} (${sfx.name})`);
    }

    console.log(`\n共 ${missing.length} 个文件缺失`);
}

function generateDownloadSuggestions(): void {
    console.log('\n🔍 Freesound Search Links\n');

    const missing = SFX_LIBRARY.filter(sfx => !fileExists(sfx.filename));

    if (missing.length === 0) {
        console.log('🎉 所有音效文件都已就位！');
        return;
    }

    for (const sfx of missing) {
        const term = sfx.nameEn || sfx.id.replace(/_/g, ' ');
        const url = `https://freesound.org/search/?q=${encodeURIComponent(term)}&f=license:"Creative+Commons+0"`;
        console.log(`📁 ${sfx.filename}`);
        console.log(`   ${sfx.name} (${sfx.nameEn || '-'})`);
        console.log(`   🔗 ${url}\n`);
    }
}

// Main
const command = process.argv[2] || 'list';

switch (command) {
    case 'list': listAll(); break;
    case 'missing': listMissing(); break;
    case 'generate': generateDownloadSuggestions(); break;
    default:
        console.log('Usage: npx tsx scripts/sfx-library-helper.ts [list|missing|generate]');
}

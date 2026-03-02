/**
 * Form definitions stored in SeriesCharacter.formsJson
 */
export interface SerializedCharacterImages {
    faceSheet?: string | null;
    threeView?: string | null;
    actionPose?: string | null;
    outfitDesign?: string | null;
    itemDesign?: string | null;
    [key: string]: string | null | undefined;
}

export interface SerializedCharacterForm {
    name: string;
    description: string;
    appearance: string;
    clothing: string;
    colors: string;
    personality?: string | null;
    order: number;
    isDefault?: boolean;  // Whether this form is the default form for the character
    images?: SerializedCharacterImages;
}

export type SeriesCharacterFormsJson = SerializedCharacterForm[];
export type SeriesCharacterImagesJson = SerializedCharacterImages;

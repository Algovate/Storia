"use client";

import { createContext, useContext, ReactNode } from "react";
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
} from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";

interface DragDropContextValue {
    items: string[];
    onReorder: (activeId: string, overId: string) => void;
}

const DragDropContext = createContext<DragDropContextValue | null>(null);

export function useDragDrop() {
    const context = useContext(DragDropContext);
    if (!context) {
        throw new Error("useDragDrop must be used within DragDropProvider");
    }
    return context;
}

interface DragDropProviderProps {
    children: ReactNode;
    items: string[];
    onReorder: (items: string[]) => void;
}

export function DragDropProvider({ children, items, onReorder }: DragDropProviderProps) {
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8, // Require 8px movement before drag starts
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        if (over && active.id !== over.id) {
            const oldIndex = items.indexOf(active.id as string);
            const newIndex = items.indexOf(over.id as string);

            const newItems = arrayMove(items, oldIndex, newIndex);
            onReorder(newItems);
        }
    };

    const handleReorder = (activeId: string, overId: string) => {
        const oldIndex = items.indexOf(activeId);
        const newIndex = items.indexOf(overId);

        if (oldIndex !== -1 && newIndex !== -1) {
            const newItems = arrayMove(items, oldIndex, newIndex);
            onReorder(newItems);
        }
    };

    return (
        <DragDropContext.Provider value={{ items, onReorder: handleReorder }}>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={items} strategy={verticalListSortingStrategy}>
                    {children}
                </SortableContext>
            </DndContext>
        </DragDropContext.Provider>
    );
}

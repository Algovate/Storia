/**
 * Unit tests for chain cascade deletion behavior
 * Tests handleChainOnPanelDelete function
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Create mock object using vi.hoisted to ensure it's initialized before module import
const mockPrisma = vi.hoisted(() => ({
    panel: {
        findUnique: vi.fn(),
        updateMany: vi.fn(),
    },
}));

// Mock the prisma module
vi.mock('@/lib/db', () => ({
    default: mockPrisma,
}));

// Import after mocking
import { handleChainOnPanelDelete } from '../chainUtils';

describe('handleChainOnPanelDelete', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('should do nothing if panel to delete does not exist', async () => {
        // Arrange
        mockPrisma.panel.findUnique.mockResolvedValue(null);

        // Act
        await handleChainOnPanelDelete('non-existent-id');

        // Assert
        expect(mockPrisma.panel.findUnique).toHaveBeenCalledWith({
            where: { id: 'non-existent-id' },
            select: { previousPanelId: true }
        });
        expect(mockPrisma.panel.updateMany).not.toHaveBeenCalled();
    });

    it('should relink subsequent panels when deleting a middle panel', async () => {
        // Arrange: [P1] → [P2] → [P3]
        // Delete P2, expect: [P1] → [P3]
        const panelToDelete = {
            previousPanelId: 'panel-1-id'
        };
        mockPrisma.panel.findUnique.mockResolvedValue(panelToDelete);
        mockPrisma.panel.updateMany.mockResolvedValue({ count: 1 });

        // Act
        await handleChainOnPanelDelete('panel-2-id');

        // Assert
        expect(mockPrisma.panel.updateMany).toHaveBeenCalledWith({
            where: { previousPanelId: 'panel-2-id' },
            data: {
                previousPanelId: 'panel-1-id',
            }
        });
    });

    it('should clear chainType and relink when deleting chain head', async () => {
        // Arrange: [P1(head)] → [P2] → [P3]
        // Delete P1, expect: [P2(standalone)] [P3(standalone)]
        const panelToDelete = {
            previousPanelId: null // Chain head has no predecessor
        };
        mockPrisma.panel.findUnique.mockResolvedValue(panelToDelete);
        mockPrisma.panel.updateMany.mockResolvedValue({ count: 2 });

        // Act
        await handleChainOnPanelDelete('panel-1-id');

        // Assert
        expect(mockPrisma.panel.updateMany).toHaveBeenCalledWith({
            where: { previousPanelId: 'panel-1-id' },
            data: {
                previousPanelId: null,
                chainType: null // Clear chain type when no new predecessor
            }
        });
    });

    it('should relink multiple subsequent panels when deleting a panel with multiple successors', async () => {
        // This shouldn't happen in normal flow (1-to-1 relationship)
        // but the function should handle updateMany correctly
        const panelToDelete = {
            previousPanelId: 'panel-0-id'
        };
        mockPrisma.panel.findUnique.mockResolvedValue(panelToDelete);
        mockPrisma.panel.updateMany.mockResolvedValue({ count: 3 });

        // Act
        await handleChainOnPanelDelete('panel-1-id');

        // Assert
        expect(mockPrisma.panel.updateMany).toHaveBeenCalledWith({
            where: { previousPanelId: 'panel-1-id' },
            data: {
                previousPanelId: 'panel-0-id',
            }
        });
    });

    it('should maintain chain integrity when deleting tail panel', async () => {
        // Arrange: [P1] → [P2] → [P3(tail)]
        // Delete P3, no panels reference P3 as predecessor
        const panelToDelete = {
            previousPanelId: 'panel-2-id'
        };
        mockPrisma.panel.findUnique.mockResolvedValue(panelToDelete);
        mockPrisma.panel.updateMany.mockResolvedValue({ count: 0 }); // No panels to update

        // Act
        await handleChainOnPanelDelete('panel-3-id');

        // Assert
        expect(mockPrisma.panel.updateMany).toHaveBeenCalledWith({
            where: { previousPanelId: 'panel-3-id' },
            data: {
                previousPanelId: 'panel-2-id',
            }
        });
        // Verify that even though count is 0, updateMany was called
        expect(mockPrisma.panel.updateMany).toHaveBeenCalledTimes(1);
    });

    it('should handle cascade deletion in long chains', async () => {
        // Arrange: [P1] → [P2] → [P3] → [P4] → [P5]
        // Delete P3, expect: [P1] → [P2] → [P4] → [P5]
        const panelToDelete = {
            previousPanelId: 'panel-2-id'
        };
        mockPrisma.panel.findUnique.mockResolvedValue(panelToDelete);
        mockPrisma.panel.updateMany.mockResolvedValue({ count: 1 });

        // Act
        await handleChainOnPanelDelete('panel-3-id');

        // Assert
        expect(mockPrisma.panel.updateMany).toHaveBeenCalledWith({
            where: { previousPanelId: 'panel-3-id' },
            data: {
                previousPanelId: 'panel-2-id',
            }
        });
    });
});

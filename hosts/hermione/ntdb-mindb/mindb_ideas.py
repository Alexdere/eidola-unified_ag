import struct
import os
import numpy as np
from typing import Union, List

"""
SYSTEM OVERVIEW
===============
1. INTRON DEFINITION - Data column metadata and serialization
2. NEURAL TOWER DATABASE - Main database class for organic data storage
3. USAGE EXAMPLES - How to grow your data organically
4. DATA RETRIEVAL - Read back your stored data
"""

# ══════════════════════════════════════════════
# [BLOCK 1]: INTRON DEFINITION - Data column metadata
# ══════════════════════════════════════════════

class Intron:
    """
    Metadata container for a data column.
    
    LAYER 1: Like a label on a file folder - tells you what's inside
    LAYER 2: Stores column name, position, size, and neural weights
    LAYER 3: Handles binary serialization for disk storage
    """
    
    def __init__(self):
        self.tower_hint = ""      # Which logical group this belongs to
        self.column_name = ""     # What this column represents
        self.position = 0         # Where data starts in file
        self.block_size = 0       # How many bytes the data occupies
        self.weights = [0.0] * 256  # Neural weights for future AI operations
    
    def serialize(self) -> bytes:
        """
        Convert intron metadata to binary format for disk storage.
        
        LAYER 1: Pack all the label information into a compact format
        LAYER 2: Encode tower name, column name, position, size, and weights
        LAYER 3: Use struct.pack for numbers, encode strings as UTF-8
        """
        # ! CRITICAL: Fixed-size strings prevent file corruption
        tower_bytes = self.tower_hint.encode('utf-8')[:32].ljust(32, b'\x00')
        column_bytes = self.column_name.encode('utf-8')[:32].ljust(32, b'\x00')
        
        return struct.pack(
            '<32s32sQQ256d',  # tower, column, position, size, weights
            tower_bytes,
            column_bytes, 
            self.position,
            self.block_size,
            *self.weights
        )

# ══════════════════════════════════════════════
# [BLOCK 2]: NEURAL TOWER DATABASE - Main storage system
# ══════════════════════════════════════════════

class NeuralTowerDB:
    """
    Organic database that grows structure dynamically.
    
    LAYER 1: Like a garden where you plant seeds without pre-digging beds
    LAYER 2: Manages file storage, tracks data columns, handles persistence
    LAYER 3: Binary file operations with NTDB header, intron tracking
    """
    
    def __init__(self, filepath: str):
        """
        Initialize database connection or create new file.
        
        LAYER 1: Open existing database or start fresh one
        LAYER 2: Set up file handle, load existing introns, or initialize
        LAYER 3: File existence check, handle management, intron loading
        """
        self.filepath = filepath
        self.introns = []  # Track all data columns
        self.file_handle = None
        
        # ! CRITICAL: File handle management prevents data loss
        if os.path.exists(filepath):
            self._load_existing_database()
        else:
            self._create_new_database()
    
    def _create_new_database(self):
        """
        Start a brand new database file with proper header.
        
        LAYER 1: Create the foundation for our data garden
        LAYER 2: Write magic number and version, open file for writing
        LAYER 3: Binary file creation with NTDB signature and version 1
        """
        self.file_handle = open(self.filepath, 'wb+')
        # Write database header
        self.file_handle.write(b'NTDB')  # Magic number identifies file type
        self.file_handle.write(struct.pack('<I', 1))  # Version 1 format
        print(f"Created new database: {self.filepath}")
    
    def _load_existing_database(self):
        """
        Load existing database and rebuild intron index.
        
        LAYER 1: Rebuild our garden map from existing layout
        LAYER 2: Open file, read header, scan for introns, rebuild memory index
        LAYER 3: File validation, header parsing, intron deserialization loop
        """
        self.file_handle = open(self.filepath, 'rb+')
        
        # Verify file header
        header = self.file_handle.read(4)
        if header != b'NTDB':
            raise ValueError(f"Invalid database file: {self.filepath}")
        
        version = struct.unpack('<I', self.file_handle.read(4))[0]
        if version != 1:
            raise ValueError(f"Unsupported database version: {version}")
        
        # Scan file for introns (simplified - would need proper indexing in production)
        file_size = os.path.getsize(self.filepath)
        current_position = 8  # After header
        
        while current_position < file_size:
            # Read intron header
            intron_data = self.file_handle.read(32 + 32 + 8 + 8 + 256*8)  # Fixed intron size
            if len(intron_data) == 0:
                break
                
            intron = Intron()
            unpacked = struct.unpack('<32s32sQQ256d', intron_data)
            
            intron.tower_hint = unpacked[0].decode('utf-8').strip('\x00')
            intron.column_name = unpacked[1].decode('utf-8').strip('\x00')
            intron.position = unpacked[2]
            intron.block_size = unpacked[3]
            intron.weights = list(unpacked[4:])
            
            self.introns.append(intron)
            current_position = self.file_handle.tell()
            
            # Skip data block to reach next intron
            self.file_handle.seek(intron.block_size, 1)
            
        print(f"Loaded database with {len(self.introns)} columns")
    
    def append(self, tower_name: str, column_name: str, data: Union[List, np.ndarray]):
        """
        Add data organically without pre-defined schema.
        
        LAYER 1: Plant a new row of crops in our garden
        LAYER 2: Convert data to bytes, create intron metadata, write to file
        LAYER 3: Data type handling, binary conversion, file positioning
        """
        # Convert data to binary format
        if isinstance(data, list):
            # Assume integers for simplicity - extend for types in production
            data_bytes = struct.pack(f'<{len(data)}q', *data)
        elif isinstance(data, np.ndarray):
            data_bytes = data.tobytes()
        elif isinstance(data, bytes):
            data_bytes = data
        else:
            raise TypeError("Data must be list, numpy array, or bytes")
        
        # Create intron metadata for this column
        intron = Intron()
        intron.position = self.file_handle.tell()
        intron.tower_hint = tower_name
        intron.column_name = column_name
        intron.block_size = len(data_bytes)
        intron.weights = [0.0] * 256  # Initialize neural weights
        
        # Write intron metadata then actual data
        intron_bytes = intron.serialize()
        self.file_handle.write(intron_bytes)
        self.file_handle.write(data_bytes)
        
        # Track this intron for future operations
        self.introns.append(intron)
        
        print(f"Added column '{column_name}' to tower '{tower_name}'")
        print(f"  Position: {intron.position}")
        print(f"  Size: {intron.block_size} bytes")
    
    def close(self):
        """
        Safely close database file.
        
        LAYER 1: Lock the garden gate when we're done
        LAYER 2: Flush buffers and close file handle
        LAYER 3: File handle cleanup and error handling
        """
        if self.file_handle:
            self.file_handle.close()
            self.file_handle = None
            print(f"Database closed: {self.filepath}")
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()
    
    def get_column(self, tower_name: str, column_name: str) -> Union[List, np.ndarray, bytes]:
        """
        Retrieve data from a specific column.
        
        LAYER 1: Harvest crops from a specific row in our garden
        LAYER 2: Find intron by tower and column, read data bytes, convert back
        LAYER 3: Intron lookup, file seeking, binary deserialization
        """
        # Find the intron for this tower and column
        target_intron = None
        for intron in self.introns:
            if intron.tower_hint == tower_name and intron.column_name == column_name:
                target_intron = intron
                break
        
        if not target_intron:
            raise ValueError(f"Column '{column_name}' not found in tower '{tower_name}'")
        
        # Seek to data position and read
        self.file_handle.seek(target_intron.position + (32 + 32 + 8 + 8 + 256*8))  # Skip intron header
        data_bytes = self.file_handle.read(target_intron.block_size)
        
        # Convert back based on data type (simplified - would store type info in production)
        try:
            # Try to decode as integers first
            num_values = len(data_bytes) // 8
            return list(struct.unpack(f'<{num_values}q', data_bytes))
        except:
            # If that fails, return as bytes
            return data_bytes

# ══════════════════════════════════════════════
# [BLOCK 3]: USAGE EXAMPLES - How to grow your data
# ══════════════════════════════════════════════

if __name__ == "__main__":
    # Create database and add data organically - structure emerges!
    with NeuralTowerDB('mydata.ntdb') as database:
        
        # Add user data - no schema required upfront
        database.append('users', 'id', [1, 2, 3, 4, 5])
        database.append('users', 'age', [25, 30, 35, 28, 32])
        database.append('users', 'name', [b'alice', b'bob', b'charlie', b'diana', b'eve'])
        database.append('users', 'email', [b'alice@x.com', b'bob@y.com', b'charlie@z.com', b'diana@w.com', b'eve@v.com'])
        
        # Structure grows! Add more columns anytime
        database.append('users', 'score', [85.5, 92.0, 78.5, 88.0, 95.5])
        
        # Add completely different tower - organic expansion
        database.append('products', 'product_id', [101, 102, 103])
        database.append('products', 'price', [19.99, 29.99, 39.99])
        
        print(f"\nDatabase now contains {len(database.introns)} columns across multiple towers")
        for intron in database.introns:
            print(f"  Tower: {intron.tower_hint}, Column: {intron.column_name}")
        
        # Example of reading data back
        user_ids = database.get_column('users', 'id')
        print(f"\nRetrieved user IDs: {user_ids}")

# ══════════════════════════════════════════════
# [BLOCK 4]: DATA RETRIEVAL - Read back your organic data
# ══════════════════════════════════════════════

"""
To modify [BLOCK 1] (Intron Definition), describe what metadata fields you need.
To modify [BLOCK 2] (Neural Tower Database), describe the database behavior you want.
To modify [BLOCK 3] (Usage Examples), describe what data patterns you want to demonstrate.
To modify [BLOCK 4] (Data Retrieval), describe how you want to read or query your data.
"""

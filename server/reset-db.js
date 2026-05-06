require('dotenv').config();
const { sequelize } = require('./models');

const resetDatabase = async () => {
  try {
    console.log('🔄 Resetting database...');
    
    // Drop all tables
    await sequelize.drop();
    console.log('✅ All tables dropped successfully.');
    
    // Recreate all tables
    await sequelize.sync({ force: true });
    console.log('✅ Database tables recreated successfully.');
    
    // Create default admin user
    const { User } = require('./models');
    const bcrypt = require('bcryptjs');
    
    const hashedPassword = await bcrypt.hash('admin123', 12);
    
    await User.create({
      name: 'System Administrator',
      email: 'admin@daams.local',
      password: hashedPassword,
      role: 'admin',
      isActive: true
    });
    
    console.log('✅ Default admin user created:');
    console.log('   Email: admin@daams.local');
    console.log('   Password: admin123');
    console.log('   ⚠️  Please change this password after first login!');
    
    console.log('🎉 Database reset completed successfully!');
    
  } catch (error) {
    console.error('❌ Database reset failed:', error);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
};

resetDatabase();

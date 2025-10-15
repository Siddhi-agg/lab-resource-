import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@lab.com' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@lab.com',
      password_hash: adminPassword,
      role: 'ADMIN',
    },
  });
  console.log('✅ Created admin user:', admin.email);

  // Create TA user
  const taPassword = await bcrypt.hash('ta123', 10);
  const ta = await prisma.user.upsert({
    where: { email: 'ta@lab.com' },
    update: {},
    create: {
      name: 'Teaching Assistant',
      email: 'ta@lab.com',
      password_hash: taPassword,
      role: 'TA',
    },
  });
  console.log('✅ Created TA user:', ta.email);

  // Create student users
  const student1Password = await bcrypt.hash('student123', 10);
  const student1 = await prisma.user.upsert({
    where: { email: 'student1@lab.com' },
    update: {},
    create: {
      name: 'John Doe',
      email: 'student1@lab.com',
      password_hash: student1Password,
      role: 'STUDENT',
    },
  });
  console.log('✅ Created student user:', student1.email);

  const student2Password = await bcrypt.hash('student123', 10);
  const student2 = await prisma.user.upsert({
    where: { email: 'student2@lab.com' },
    update: {},
    create: {
      name: 'Jane Smith',
      email: 'student2@lab.com',
      password_hash: student2Password,
      role: 'STUDENT',
    },
  });
  console.log('✅ Created student user:', student2.email);

  // Create resources
  const computerLab = await prisma.resource.upsert({
    where: { id: 'comp-lab-a' },
    update: {},
    create: {
      id: 'comp-lab-a',
      name: 'Computer Lab A',
      description:
        'Main computer lab with 20 workstations and high-speed internet',
      capacity: 20,
      slotDuration: 120,
      startHour: 8,
      endHour: 22,
    },
  });
  console.log('✅ Created resource:', computerLab.name);

  const physicsLab = await prisma.resource.upsert({
    where: { id: 'physics-lab' },
    update: {},
    create: {
      id: 'physics-lab',
      name: 'Physics Lab',
      description: 'Equipped with modern physics experiment equipment',
      capacity: 15,
      slotDuration: 120,
      startHour: 9,
      endHour: 18,
    },
  });
  console.log('✅ Created resource:', physicsLab.name);

  const chemistryLab = await prisma.resource.upsert({
    where: { id: 'chem-lab-b' },
    update: {},
    create: {
      id: 'chem-lab-b',
      name: 'Chemistry Lab B',
      description: 'Chemistry lab with fume hoods and safety equipment',
      capacity: 12,
      slotDuration: 120,
      startHour: 8,
      endHour: 20,
    },
  });
  console.log('✅ Created resource:', chemistryLab.name);

  // Create recurring rules for Computer Lab A (Monday to Friday)
  // Use Monday of the current week as the start date so the whole week has slots
  const today = new Date();
  const day = today.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const weekMonday = new Date(today);
  weekMonday.setDate(today.getDate() + diffToMonday);
  weekMonday.setHours(0, 0, 0, 0);

  const oneYearLater = new Date(weekMonday);
  oneYearLater.setFullYear(weekMonday.getFullYear() + 1);

  // Monday to Sunday (0=Sunday, 1=Monday, ..., 6=Saturday)
  for (let day = 0; day <= 6; day++) {
    await prisma.recurringRule.upsert({
      where: { id: `comp-lab-rule-${day}` },
      update: {},
      create: {
        id: `comp-lab-rule-${day}`,
        resourceId: computerLab.id,
        dayOfWeek: day,
        startTime: '08:00',
        endTime: '22:00',
        startDate: weekMonday,
        endDate: oneYearLater,
      },
    });
  }
  console.log('✅ Created recurring rules for Computer Lab A (Mon-Sun)');

  // Create recurring rules for Physics Lab (Monday to Friday)
  for (let day = 1; day <= 5; day++) {
    await prisma.recurringRule.upsert({
      where: { id: `physics-lab-rule-${day}` },
      update: {},
      create: {
        id: `physics-lab-rule-${day}`,
        resourceId: physicsLab.id,
        dayOfWeek: day,
        startTime: '09:00',
        endTime: '18:00',
        startDate: weekMonday,
        endDate: oneYearLater,
      },
    });
  }
  console.log('✅ Created recurring rules for Physics Lab (Mon-Fri)');

  // Create recurring rules for Chemistry Lab (Monday to Sunday)
  for (let day = 0; day <= 6; day++) {
    await prisma.recurringRule.upsert({
      where: { id: `chem-lab-rule-${day}` },
      update: {},
      create: {
        id: `chem-lab-rule-${day}`,
        resourceId: chemistryLab.id,
        dayOfWeek: day,
        startTime: '08:00',
        endTime: '20:00',
        startDate: weekMonday,
        endDate: oneYearLater,
      },
    });
  }
  console.log('✅ Created recurring rules for Chemistry Lab (Mon-Sun)');

  console.log('\n🎉 Database seeded successfully!');
  console.log('\n📝 Test Credentials:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Admin:    admin@lab.com / admin123');
  console.log('TA:       ta@lab.com / ta123');
  console.log('Student1: student1@lab.com / student123');
  console.log('Student2: student2@lab.com / student123');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

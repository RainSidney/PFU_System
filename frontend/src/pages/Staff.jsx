import { useState } from 'react';
import StaffTab from '../components/StaffTab';
import CustomersTab from '../components/CustomersTab';

export default function Staff() {
  const [tab, setTab] = useState('staff');

  const tabClass = (name) =>
    `-mb-px border-b-2 px-4 py-2 ${
      tab === name
        ? 'border-[#586FFB] font-medium text-[#586FFB]'
        : 'border-transparent text-gray-500 hover:text-gray-700'
    }`;

  return (
    <div className="p-6">
      <h1 className="mb-4 text-2xl font-bold">Staff &amp; Customers</h1>

      <div className="mb-6 flex border-b">
        <button className={tabClass('staff')} onClick={() => setTab('staff')}>
          Staff
        </button>
        <button className={tabClass('customers')} onClick={() => setTab('customers')}>
          Customers
        </button>
      </div>

      {tab === 'staff' ? <StaffTab /> : <CustomersTab />}
    </div>
  );
}

import Sidebar from "../../components/Sidebar";
import { Web3Provider } from "../../context/Web3Context";
import { NicheProvider } from "../../context/NicheContext";
import { XMTPProviderWrapper } from "../../context/XMTPContext";
import AppGuard from "../../components/AppGuard";
import SecurityBanner from "../../components/SecurityBanner";
import WithdrawableBanner from "../../components/WithdrawableBanner";

export default function AppLayout({ children }) {
  return (
    <Web3Provider>
      <XMTPProviderWrapper>
        <NicheProvider>
          <div className="app-container">
            <Sidebar />
            <main className="main-content">
              <AppGuard>
                <WithdrawableBanner />
                <SecurityBanner />
                {children}
              </AppGuard>
            </main>
          </div>
        </NicheProvider>
      </XMTPProviderWrapper>
    </Web3Provider>
  );
}

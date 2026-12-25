/* ECE Virtual Labs → VLSI / HDL Lab experiments: each has the Verilog design, a self-checking testbench, the
   equivalent VHDL (reference), theory and procedure. Simulated by ./verilog.ts. */
import type { Tech } from './verilog'
import { MORE_HDL } from './moreExperiments'

export type HdlParams = { kind: 'hdl'; exp: string; design: string; tb: string; tech: Tech; clock: number; /** simulate without gate delays */ ideal?: boolean; obs?: Record<string, string> }
export type HdlExperiment = {
  id: string; lab: 'vlsi'; short: string; title: string; level: 'Basic' | 'Intermediate' | 'Advanced'; minutes: number
  file: string; module: string; symbol: string
  aim: string; theory: string; apparatus: string[]; procedure: string[]; observe: string[]
  design: string; tb: string; vhdl: string; clock: number; seq: boolean
  params: () => HdlParams
}

const APP = ['Verilog HDL', 'Event-driven simulator', 'Waveform viewer', 'Logic synthesis (standard cells)']

const ADDER = `// 4-bit binary adder (RTL)
module adder_4bit (
  input  [3:0] A,      // first operand
  input  [3:0] B,      // second operand
  output [3:0] Sum,    // 4-bit sum
  output       Cout    // carry out
);
  // the 5-bit result {Cout, Sum} holds the carry
  assign {Cout, Sum} = A + B;
endmodule
`
const ADDER_TB = `\`timescale 1ns/1ps
// Self-checking testbench for adder_4bit
module tb_adder_4bit;
  reg  [3:0] A, B;
  wire [3:0] Sum;
  wire       Cout;
  reg  [3:0] va [0:3];
  reg  [3:0] vb [0:3];
  integer i, pass = 0, fail = 0;

  // device under test
  adder_4bit dut (.A(A), .B(B), .Sum(Sum), .Cout(Cout));

  initial begin
    $display("INFO: Testbench tb_adder_4bit started");
    va[0] = 4'd5;  vb[0] = 4'd3;
    va[1] = 4'd9;  vb[1] = 4'd6;
    va[2] = 4'd12; vb[2] = 4'd7;
    va[3] = 4'd15; vb[3] = 4'd15;
    $display("INFO: Applying %0d test vectors (100 ns each)", 4);
    for (i = 0; i < 4; i = i + 1) begin
      A = va[i]; B = vb[i];
      #100;
      if ({Cout, Sum} === A + B) begin
        $display("A=%0d B=%0d -> Sum=%0d Cout=%0d   PASS", A, B, Sum, Cout);
        pass = pass + 1;
      end else begin
        $display("A=%0d B=%0d -> Sum=%0d Cout=%0d   FAIL (expected %0d)", A, B, Sum, Cout, A + B);
        fail = fail + 1;
      end
    end
    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;
  end
endmodule
`
const ADDER_VHD = `-- 4-bit binary adder (VHDL reference)
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity adder_4bit is
  port (
    A    : in  std_logic_vector(3 downto 0);
    B    : in  std_logic_vector(3 downto 0);
    Sum  : out std_logic_vector(3 downto 0);
    Cout : out std_logic
  );
end entity;

architecture rtl of adder_4bit is
  signal r : unsigned(4 downto 0);
begin
  r    <= resize(unsigned(A), 5) + resize(unsigned(B), 5);
  Sum  <= std_logic_vector(r(3 downto 0));
  Cout <= r(4);
end architecture;
`

const MUX = `// 4-to-1 multiplexer
module mux4to1 (
  input  [3:0] D,    // data inputs D[0] .. D[3]
  input  [1:0] S,    // select lines
  output reg   Y     // selected output
);
  always @(*) begin
    case (S)
      2'b00:   Y = D[0];
      2'b01:   Y = D[1];
      2'b10:   Y = D[2];
      default: Y = D[3];
    endcase
  end
endmodule
`
const MUX_TB = `\`timescale 1ns/1ps
// Self-checking testbench for mux4to1
module tb_mux4to1;
  reg  [3:0] D;
  reg  [1:0] S;
  wire       Y;
  integer i, pass = 0, fail = 0;

  mux4to1 dut (.D(D), .S(S), .Y(Y));

  initial begin
    $display("INFO: Testbench tb_mux4to1 started");
    D = 4'b1010;
    for (i = 0; i < 8; i = i + 1) begin
      if (i == 4) D = 4'b0110;
      S = i;
      #50;
      if (Y === D[S]) begin
        $display("D=%b S=%b -> Y=%b   PASS", D, S, Y);
        pass = pass + 1;
      end else begin
        $display("D=%b S=%b -> Y=%b   FAIL (expected %b)", D, S, Y, D[S]);
        fail = fail + 1;
      end
    end
    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;
  end
endmodule
`
const MUX_VHD = `-- 4-to-1 multiplexer (VHDL reference)
library ieee;
use ieee.std_logic_1164.all;

entity mux4to1 is
  port (
    D : in  std_logic_vector(3 downto 0);
    S : in  std_logic_vector(1 downto 0);
    Y : out std_logic
  );
end entity;

architecture rtl of mux4to1 is
begin
  with S select
    Y <= D(0) when "00",
         D(1) when "01",
         D(2) when "10",
         D(3) when others;
end architecture;
`

const FF = `// D, JK and T flip-flops with asynchronous reset
module flip_flops (
  input      clk,
  input      rst,        // active-high asynchronous reset
  input      d, j, k, t,
  output reg qd,         // D flip-flop
  output reg qjk,        // JK flip-flop
  output reg qt          // T flip-flop
);
  always @(posedge clk or posedge rst) begin
    if (rst) begin
      qd  <= 1'b0;
      qjk <= 1'b0;
      qt  <= 1'b0;
    end else begin
      qd <= d;                       // D: copy the input
      case ({j, k})                  // JK: hold / reset / set / toggle
        2'b00: qjk <= qjk;
        2'b01: qjk <= 1'b0;
        2'b10: qjk <= 1'b1;
        2'b11: qjk <= ~qjk;
      endcase
      if (t) qt <= ~qt;              // T: toggle when t = 1
    end
  end
endmodule
`
const FF_TB = `\`timescale 1ns/1ps
// Testbench for flip_flops: a reference model checks every clock
module tb_flip_flops;
  reg  clk = 0, rst = 1;
  reg  d = 0, j = 0, k = 0, t = 0;
  wire qd, qjk, qt;
  reg  md, mjk, mt;             // reference model
  reg  [3:0] vec [0:9];         // {d, j, k, t}
  integer i, pass = 0, fail = 0;

  flip_flops dut (.clk(clk), .rst(rst), .d(d), .j(j), .k(k), .t(t), .qd(qd), .qjk(qjk), .qt(qt));

  always #10 clk = ~clk;        // 50 MHz clock (20 ns period)

  always @(posedge clk or posedge rst)
    if (rst) begin md <= 0; mjk <= 0; mt <= 0; end
    else begin
      md  <= d;
      mjk <= (j & k) ? ~mjk : j ? 1'b1 : k ? 1'b0 : mjk;
      mt  <= t ? ~mt : mt;
    end

  initial begin
    $display("INFO: Testbench tb_flip_flops started");
    vec[0] = 4'b1101; vec[1] = 4'b0011; vec[2] = 4'b1000; vec[3] = 4'b0101;
    vec[4] = 4'b1111; vec[5] = 4'b0110; vec[6] = 4'b1001; vec[7] = 4'b0000;
    vec[8] = 4'b1111; vec[9] = 4'b0011;
    #25 rst = 0;
    $display("INFO: Reset released at %0t ns", $time);
    for (i = 0; i < 10; i = i + 1) begin
      @(negedge clk) {d, j, k, t} = vec[i];
      @(posedge clk) #1;
      if (qd === md && qjk === mjk && qt === mt) begin
        $display("d=%b j=%b k=%b t=%b -> Qd=%b Qjk=%b Qt=%b   PASS", d, j, k, t, qd, qjk, qt);
        pass = pass + 1;
      end else begin
        $display("d=%b j=%b k=%b t=%b -> Qd=%b Qjk=%b Qt=%b   FAIL (expected %b %b %b)", d, j, k, t, qd, qjk, qt, md, mjk, mt);
        fail = fail + 1;
      end
    end
    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;
  end
endmodule
`
const FF_VHD = `-- D, JK and T flip-flops (VHDL reference)
library ieee;
use ieee.std_logic_1164.all;

entity flip_flops is
  port (
    clk, rst   : in  std_logic;
    d, j, k, t : in  std_logic;
    qd, qjk, qt : out std_logic
  );
end entity;

architecture rtl of flip_flops is
  signal rd, rjk, rt : std_logic := '0';
begin
  process (clk, rst)
  begin
    if rst = '1' then
      rd <= '0'; rjk <= '0'; rt <= '0';
    elsif rising_edge(clk) then
      rd <= d;
      if j = '1' and k = '1' then rjk <= not rjk;
      elsif j = '1' then rjk <= '1';
      elsif k = '1' then rjk <= '0';
      end if;
      if t = '1' then rt <= not rt; end if;
    end if;
  end process;
  qd <= rd; qjk <= rjk; qt <= rt;
end architecture;
`

const CNT = `// 4-bit up/down counter with enable and terminal count
module counter_4bit (
  input            clk,
  input            rst,     // asynchronous reset (active high)
  input            en,      // count enable
  input            up,      // 1 = count up, 0 = count down
  output reg [3:0] count,
  output           tc       // terminal count: 15 going up, 0 going down
);
  always @(posedge clk or posedge rst) begin
    if (rst)
      count <= 4'd0;
    else if (en)
      count <= up ? count + 4'd1 : count - 4'd1;
  end

  assign tc = en & (up ? (count == 4'd15) : (count == 4'd0));
endmodule
`
const CNT_TB = `\`timescale 1ns/1ps
// Testbench for counter_4bit
module tb_counter_4bit;
  reg  clk = 0, rst = 1, en = 0, up = 1;
  wire [3:0] count;
  wire tc;
  reg  [3:0] expected = 0;
  integer pass = 0, fail = 0;

  counter_4bit dut (.clk(clk), .rst(rst), .en(en), .up(up), .count(count), .tc(tc));

  always #10 clk = ~clk;          // 20 ns clock period

  // compare the counter with the expected value after every clock edge
  always @(posedge clk) begin
    #1;
    if (count === expected) pass = pass + 1;
    else begin
      fail = fail + 1;
      $display("FAIL at %0t ns: count=%0d expected %0d", $time, count, expected);
    end
  end

  initial begin
    $display("INFO: Testbench tb_counter_4bit started");
    #15 rst = 0; en = 1; up = 1;
    // inputs change on the falling edge; the counter moves on the next rising edge
    repeat (18) @(negedge clk) expected = expected + 1;
    @(negedge clk) en = 0;
    $display("Count up   (18 clocks, 15 wraps to 0) : count=%0d   %s", count, fail ? "FAIL" : "PASS");
    repeat (3) @(negedge clk);
    $display("Hold       (en = 0, 3 clocks)         : count=%0d   %s", count, fail ? "FAIL" : "PASS");
    up = 0; en = 1; expected = expected - 1;
    repeat (4) @(negedge clk) expected = expected - 1;
    @(negedge clk) en = 0;
    $display("Count down (5 clocks)                 : count=%0d   %s", count, fail ? "FAIL" : "PASS");
    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;
  end
endmodule
`
const CNT_VHD = `-- 4-bit up/down counter (VHDL reference)
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity counter_4bit is
  port (
    clk, rst, en, up : in  std_logic;
    count            : out std_logic_vector(3 downto 0);
    tc               : out std_logic
  );
end entity;

architecture rtl of counter_4bit is
  signal c : unsigned(3 downto 0) := (others => '0');
begin
  process (clk, rst)
  begin
    if rst = '1' then
      c <= (others => '0');
    elsif rising_edge(clk) then
      if en = '1' then
        if up = '1' then c <= c + 1; else c <= c - 1; end if;
      end if;
    end if;
  end process;
  count <= std_logic_vector(c);
  tc <= '1' when en = '1' and ((up = '1' and c = 15) or (up = '0' and c = 0)) else '0';
end architecture;
`

const FSM = `// Moore FSM: detects the sequence 1011 (overlapping)
module seq_detector_1011 (
  input      clk,
  input      rst,
  input      din,          // serial input, one bit per clock
  output reg detected      // 1 for one clock after "1011"
);
  localparam S0 = 3'd0,    // nothing matched
             S1 = 3'd1,    // "1"
             S2 = 3'd2,    // "10"
             S3 = 3'd3,    // "101"
             S4 = 3'd4;    // "1011" found
  reg [2:0] state, next;

  // state register
  always @(posedge clk or posedge rst)
    if (rst) state <= S0;
    else     state <= next;

  // next-state logic
  always @(*) begin
    case (state)
      S0: next = din ? S1 : S0;
      S1: next = din ? S1 : S2;
      S2: next = din ? S3 : S0;
      S3: next = din ? S4 : S2;
      S4: next = din ? S1 : S2;
      default: next = S0;
    endcase
  end

  // Moore output depends only on the state
  always @(*) detected = (state == S4);
endmodule
`
const FSM_TB = `\`timescale 1ns/1ps
// Testbench for seq_detector_1011
module tb_seq_detector;
  reg  clk = 0, rst = 1, din = 0;
  wire detected;
  reg  [15:0] stream = 16'b1011_0110_1011_1011;
  reg  [3:0]  last = 0;          // last four bits seen (reference)
  integer i, found = 0, pass = 0, fail = 0;

  seq_detector_1011 dut (.clk(clk), .rst(rst), .din(din), .detected(detected));

  always #10 clk = ~clk;

  initial begin
    $display("INFO: Testbench tb_seq_detector started");
    $display("INFO: Input stream %b (MSB first)", stream);
    #15 rst = 0;
    for (i = 15; i >= 0; i = i - 1) begin
      @(negedge clk) din = stream[i];
      @(posedge clk) #1;
      last = {last[2:0], din};
      if (detected === (last == 4'b1011)) pass = pass + 1;
      else begin
        fail = fail + 1;
        $display("FAIL at %0t ns: din=%b detected=%b", $time, din, detected);
      end
      if (detected) begin
        found = found + 1;
        $display("Sequence 1011 detected at %0t ns   PASS", $time);
      end
    end
    $display("INFO: %0d detections in %0d bits", found, 16);
    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;
  end
endmodule
`
const FSM_VHD = `-- Moore FSM, sequence 1011 detector (VHDL reference)
library ieee;
use ieee.std_logic_1164.all;

entity seq_detector_1011 is
  port (clk, rst, din : in std_logic; detected : out std_logic);
end entity;

architecture rtl of seq_detector_1011 is
  type state_t is (S0, S1, S2, S3, S4);
  signal state, nxt : state_t;
begin
  process (clk, rst)
  begin
    if rst = '1' then state <= S0;
    elsif rising_edge(clk) then state <= nxt;
    end if;
  end process;

  process (state, din)
  begin
    case state is
      when S0 => if din = '1' then nxt <= S1; else nxt <= S0; end if;
      when S1 => if din = '1' then nxt <= S1; else nxt <= S2; end if;
      when S2 => if din = '1' then nxt <= S3; else nxt <= S0; end if;
      when S3 => if din = '1' then nxt <= S4; else nxt <= S2; end if;
      when S4 => if din = '1' then nxt <= S1; else nxt <= S2; end if;
    end case;
  end process;

  detected <= '1' when state = S4 else '0';
end architecture;
`

const ALU = `// 4-bit ALU with carry and zero flags
module alu_4bit (
  input      [3:0] A,
  input      [3:0] B,
  input      [2:0] op,      // operation select
  output reg [3:0] Y,
  output reg       carry,   // carry (ADD) or borrow (SUB)
  output           zero     // 1 when Y == 0
);
  always @(*) begin
    carry = 1'b0;
    case (op)
      3'b000: {carry, Y} = A + B;    // ADD
      3'b001: {carry, Y} = A - B;    // SUB
      3'b010: Y = A & B;             // AND
      3'b011: Y = A | B;             // OR
      3'b100: Y = A ^ B;             // XOR
      3'b101: Y = ~A;                // NOT A
      3'b110: Y = A << 1;            // shift left
      default: Y = A >> 1;           // shift right
    endcase
  end

  assign zero = (Y == 4'd0);
endmodule
`
const ALU_TB = `\`timescale 1ns/1ps
// Testbench for alu_4bit: two operand pairs through all 8 operations
module tb_alu_4bit;
  reg  [3:0] A, B;
  reg  [2:0] op;
  wire [3:0] Y;
  wire carry, zero;
  reg  [23:0] name [0:7];
  reg  [4:0]  golden [0:15];     // {carry, Y}
  integer i, pass = 0, fail = 0;

  alu_4bit dut (.A(A), .B(B), .op(op), .Y(Y), .carry(carry), .zero(zero));

  initial begin
    $display("INFO: Testbench tb_alu_4bit started");
    name[0] = "ADD"; name[1] = "SUB"; name[2] = "AND"; name[3] = "OR";
    name[4] = "XOR"; name[5] = "NOT"; name[6] = "SHL"; name[7] = "SHR";
    // A = 9, B = 5
    golden[0] = 5'd14; golden[1] = 5'd4;  golden[2] = 5'd1;  golden[3] = 5'd13;
    golden[4] = 5'd12; golden[5] = 5'd6;  golden[6] = 5'd2;  golden[7] = 5'd4;
    // A = 12, B = 7
    golden[8]  = 5'd19; golden[9]  = 5'd5; golden[10] = 5'd4; golden[11] = 5'd15;
    golden[12] = 5'd11; golden[13] = 5'd3; golden[14] = 5'd8; golden[15] = 5'd6;
    for (i = 0; i < 16; i = i + 1) begin
      if (i < 8) begin A = 4'd9; B = 4'd5; end
      else       begin A = 4'd12; B = 4'd7; end
      op = i;
      #50;
      if ({carry, Y} === golden[i] && zero === (Y == 0)) begin
        $display("%s  A=%0d B=%0d -> Y=%0d carry=%b zero=%b   PASS", name[op], A, B, Y, carry, zero);
        pass = pass + 1;
      end else begin
        $display("%s  A=%0d B=%0d -> Y=%0d carry=%b   FAIL (expected Y=%0d carry=%b)", name[op], A, B, Y, carry, golden[i] % 16, golden[i] / 16);
        fail = fail + 1;
      end
    end
    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;
  end
endmodule
`
const ALU_VHD = `-- 4-bit ALU (VHDL reference)
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity alu_4bit is
  port (
    A, B  : in  std_logic_vector(3 downto 0);
    op    : in  std_logic_vector(2 downto 0);
    Y     : out std_logic_vector(3 downto 0);
    carry : out std_logic;
    zero  : out std_logic
  );
end entity;

architecture rtl of alu_4bit is
  signal r : unsigned(4 downto 0);
begin
  process (A, B, op)
    variable a5, b5 : unsigned(4 downto 0);
  begin
    a5 := resize(unsigned(A), 5); b5 := resize(unsigned(B), 5);
    case op is
      when "000"  => r <= a5 + b5;
      when "001"  => r <= a5 - b5;
      when "010"  => r <= a5 and b5;
      when "011"  => r <= a5 or b5;
      when "100"  => r <= a5 xor b5;
      when "101"  => r <= '0' & not unsigned(A);
      when "110"  => r <= '0' & shift_left(unsigned(A), 1);
      when others => r <= '0' & shift_right(unsigned(A), 1);
    end case;
  end process;
  Y     <= std_logic_vector(r(3 downto 0));
  carry <= r(4) when op = "000" or op = "001" else '0';
  zero  <= '1' when r(3 downto 0) = 0 else '0';
end architecture;
`

const MAC = `// Multiply-accumulate unit: the block taken through the ASIC flow
module mac_unit #(parameter W = 8) (
  input                  clk,
  input                  rst,
  input                  en,
  input      [W-1:0]     a,
  input      [W-1:0]     b,
  output reg [2*W+3:0]   acc     // 2W + 4 bits: room for 16 products
);
  always @(posedge clk or posedge rst) begin
    if (rst)     acc <= 0;
    else if (en) acc <= acc + a * b;
  end
endmodule
`
const MAC_TB = `\`timescale 1ns/1ps
// Testbench for mac_unit (W = 8)
module tb_mac_unit;
  reg  clk = 0, rst = 1, en = 0;
  reg  [7:0]  a = 0, b = 0;
  wire [19:0] acc;
  reg  [19:0] model = 0;
  integer i, pass = 0, fail = 0;

  mac_unit #(.W(8)) dut (.clk(clk), .rst(rst), .en(en), .a(a), .b(b), .acc(acc));

  always #5 clk = ~clk;           // 100 MHz clock

  initial begin
    $display("INFO: Testbench tb_mac_unit started (100 MHz clock)");
    #12 rst = 0;
    for (i = 1; i <= 8; i = i + 1) begin
      @(negedge clk) begin a = i * 29; b = 255 - i * 17; en = 1; end
      @(posedge clk) #1;
      model = model + a * b;
      if (acc === model) begin
        $display("a=%0d b=%0d -> acc=%0d   PASS", a, b, acc);
        pass = pass + 1;
      end else begin
        $display("a=%0d b=%0d -> acc=%0d   FAIL (expected %0d)", a, b, acc, model);
        fail = fail + 1;
      end
    end
    @(negedge clk) en = 0;
    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;
  end
endmodule
`
const MAC_VHD = `-- Multiply-accumulate unit (VHDL reference)
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity mac_unit is
  generic (W : integer := 8);
  port (
    clk, rst, en : in  std_logic;
    a, b         : in  std_logic_vector(W-1 downto 0);
    acc          : out std_logic_vector(2*W+3 downto 0)
  );
end entity;

architecture rtl of mac_unit is
  signal r : unsigned(2*W+3 downto 0) := (others => '0');
begin
  process (clk, rst)
  begin
    if rst = '1' then r <= (others => '0');
    elsif rising_edge(clk) then
      if en = '1' then r <= r + resize(unsigned(a) * unsigned(b), 2*W+4); end if;
    end if;
  end process;
  acc <= std_logic_vector(r);
end architecture;
`

type Def = Omit<HdlExperiment, 'params' | 'lab' | 'apparatus'> & { apparatus?: string[] }
const DEFS: Def[] = [
  {
    id: 'hdl-adder', short: '4-Bit Adder (Verilog)', title: '4-Bit Adder in Verilog', level: 'Basic', minutes: 20, file: 'adder_4bit.v', module: 'adder_4bit', symbol: 'Σ',
    design: ADDER, tb: ADDER_TB, vhdl: ADDER_VHD, clock: 100, seq: false,
    aim: 'To design a 4-bit binary adder in Verilog, verify it with a self-checking testbench and synthesize it to standard cells.',
    theory: 'A 4-bit adder adds two 4-bit numbers A and B and gives a 4-bit Sum and a carry out (Cout); the largest result is 15 + 15 = 30, which needs 5 bits. In hardware it is a chain of full adders (ripple-carry): each full adder computes Sum = a ⊕ b ⊕ cin and Cout = ab + cin(a ⊕ b), and the carry ripples from bit 0 to bit 3, so the delay grows with the width. In Verilog the behaviour is written in one line with a concatenation on the left-hand side: assign {Cout, Sum} = A + B; the synthesis tool maps the "+" onto adder cells.',
    procedure: ['Open the Design & Simulate tab and read adder_4bit.v: two 4-bit inputs, a 4-bit Sum and Cout.', 'Click Compile and check that there are no errors.', 'Click Run Simulation: the testbench applies four input pairs, 100 ns apart.', 'Read the Testbench Output: every line must say PASS.', 'Move the cursor on the waveform to each 100 ns step and note A, B, Sum and Cout.', 'Look at the Synthesis Results: cells, area, power and the worst-case delay; try another technology node.', 'Fill the observation table and submit the report.'],
    observe: ['5 + 3 = 8 with Cout = 0.', '12 + 7 = 19: Sum = 3 and Cout = 1 (19 − 16).', '15 + 15 = 30: Sum = 14 and Cout = 1.', 'Synthesis maps the adder onto 1 half adder and 3 full adders.'],
  },
  {
    id: 'hdl-mux', short: 'Multiplexer (MUX)', title: '4-to-1 Multiplexer', level: 'Basic', minutes: 15, file: 'mux4to1.v', module: 'mux4to1', symbol: 'MUX',
    design: MUX, tb: MUX_TB, vhdl: MUX_VHD, clock: 100, seq: false,
    aim: 'To design a 4-to-1 multiplexer with a case statement and verify it for every select value.',
    theory: 'A multiplexer routes one of several inputs to a single output. A 4-to-1 MUX has data inputs D0–D3, two select lines S1 S0 and output Y = S1\'S0\'·D0 + S1\'S0·D1 + S1S0\'·D2 + S1S0·D3. In Verilog a combinational always @(*) block with a case statement describes it; the default branch makes sure Y is assigned for every select value, otherwise the tool would infer a latch. Synthesis builds it from 2:1 multiplexer cells.',
    procedure: ['Read mux4to1.v: the case statement selects D[0]..D[3] with S.', 'Click Compile, then Run Simulation.', 'The testbench tries S = 00, 01, 10, 11 for two data words (1010 and 0110).', 'Check every line says PASS and that Y follows the selected bit in the waveform.', 'Remove the default branch, compile and synthesize: note the latch warning, then put it back.', 'Record the observations and submit the report.'],
    observe: ['With D = 1010: Y = 0, 1, 0, 1 for S = 00, 01, 10, 11.', 'With D = 0110: Y = 0, 1, 1, 0.', 'Without a default (or full case) the synthesizer infers a latch.'],
  },
  {
    id: 'hdl-ff', short: 'Flip-Flop (D, JK, T)', title: 'D, JK and T Flip-Flops', level: 'Intermediate', minutes: 20, file: 'flip_flops.v', module: 'flip_flops', symbol: 'FF',
    design: FF, tb: FF_TB, vhdl: FF_VHD, clock: 50, seq: true,
    aim: 'To model D, JK and T flip-flops with asynchronous reset in Verilog and verify them against a reference model.',
    theory: 'Flip-flops are edge-triggered storage elements: the output changes only on the active (rising) clock edge. D flip-flop: Q⁺ = D. JK flip-flop: J K = 00 hold, 01 reset, 10 set, 11 toggle (Q⁺ = JQ\' + K\'Q). T flip-flop: Q⁺ = T ⊕ Q (toggle when T = 1). In Verilog they are written in always @(posedge clk or posedge rst) with non-blocking assignments (<=), so every register samples its inputs at the same instant. The reset in the sensitivity list makes it asynchronous: Q clears as soon as rst rises, without waiting for the clock.',
    procedure: ['Read flip_flops.v: one clocked always block holds all three flip-flops.', 'Compile and run: the testbench drives a 50 MHz clock and ten input combinations.', 'Check the Testbench Output: each cycle is compared with the reference model.', 'On the waveform, place the cursor just after a rising edge and confirm Qd = d, the JK action and the T toggle.', 'Note that outputs change only at rising edges, never between them.', 'Synthesize: there are 3 flip-flops with reset and a few gates.', 'Record the truth tables and submit the report.'],
    observe: ['Qd copies d at every rising edge.', 'J K = 11 toggles Qjk; 10 sets; 01 resets; 00 holds.', 'Qt toggles on each edge while t = 1.', 'All outputs are 0 while rst = 1.'],
  },
  {
    id: 'hdl-counter', short: 'Counter', title: '4-Bit Up/Down Counter', level: 'Intermediate', minutes: 20, file: 'counter_4bit.v', module: 'counter_4bit', symbol: 'CNT',
    design: CNT, tb: CNT_TB, vhdl: CNT_VHD, clock: 100, seq: true,
    aim: 'To design a synchronous 4-bit up/down counter with enable and terminal count, and verify counting, holding and wrap-around.',
    theory: 'A synchronous counter is a register plus an incrementer/decrementer: on every rising clock edge count ← count ± 1 when enabled. A 4-bit counter goes 0 → 15 and wraps to 0 (modulo 16). The enable input holds the value; the up input selects the direction. The terminal count output tc is 1 on the last state (15 counting up, 0 counting down) and is used to cascade counters. All bits change on the same clock edge, unlike a ripple counter.',
    procedure: ['Read counter_4bit.v and the testbench (20 ns clock).', 'Compile and run the simulation.', 'Watch count rise 0 → 15, wrap to 0 and continue; check tc pulses at 15.', 'See the counter hold while en = 0, then count down.', 'Confirm the testbench reports PASS for all three phases.', 'Synthesize and note the 4 flip-flops and the adder/subtractor; read the maximum clock frequency.', 'Fill the observation table and submit.'],
    observe: ['count increments on every rising edge while en = 1 and up = 1.', 'After 15 the counter wraps to 0 and tc = 1 at 15.', 'count holds its value while en = 0.', 'With up = 0 it counts down.'],
  },
  {
    id: 'hdl-fsm', short: 'FSM Design', title: 'FSM: 1011 Sequence Detector', level: 'Advanced', minutes: 25, file: 'seq_detector_1011.v', module: 'seq_detector_1011', symbol: 'FSM',
    design: FSM, tb: FSM_TB, vhdl: FSM_VHD, clock: 100, seq: true,
    aim: 'To design a Moore finite state machine that detects the overlapping sequence 1011 on a serial input.',
    theory: 'A finite state machine (FSM) has a state register, next-state logic and output logic. In a Moore machine the output depends only on the state; in a Mealy machine it also depends on the input. The 1011 detector has five states: S0 (nothing), S1 ("1"), S2 ("10"), S3 ("101") and S4 ("1011", output 1). Overlapping detection means that after a match the machine keeps the useful suffix: from S4 a 1 goes to S1 and a 0 to S2 ("10"). The usual Verilog style uses three blocks: a clocked state register, a combinational next-state case statement and the output logic.',
    procedure: ['Draw the state diagram for 1011 (overlapping) and compare it with the case statement.', 'Compile and run: the testbench sends 1011 0110 1011 1011, one bit per clock.', 'Check the detections in the Testbench Output and on the waveform (dut.state shows the state).', 'Count how many times detected goes high: overlapping matches count separately.', 'Synthesize: 3 state flip-flops plus next-state logic.', 'Record the state sequence and submit the report.'],
    observe: ['detected goes high for one clock after each 1011.', 'The stream 1011 0110 1011 1011 gives 4 detections because matches overlap.', 'state moves S0 → S1 → S2 → S3 → S4 for 1, 0, 1, 1.'],
  },
  {
    id: 'hdl-alu', short: 'ALU Design', title: '4-Bit ALU', level: 'Advanced', minutes: 25, file: 'alu_4bit.v', module: 'alu_4bit', symbol: 'ALU',
    design: ALU, tb: ALU_TB, vhdl: ALU_VHD, clock: 100, seq: false,
    aim: 'To design a 4-bit arithmetic logic unit with 8 operations and carry/zero flags, and verify every operation.',
    theory: 'The ALU is the computing block of a processor. A 3-bit opcode selects one of 8 operations: ADD, SUB, AND, OR, XOR, NOT, shift left and shift right. Arithmetic results are 5 bits wide so the carry (or borrow for SUB) appears in the carry flag; the zero flag is 1 when the result is 0. In Verilog the ALU is a combinational always @(*) block with a case on the opcode; assigning carry = 0 at the top gives it a value for every operation and avoids a latch. Synthesis builds an adder, a subtractor, the logic gates and an 8-way multiplexer.',
    procedure: ['Read alu_4bit.v and the opcode table in the comments.', 'Compile and run: all 8 operations are tested with A = 9, B = 5 and A = 12, B = 7.', 'Check the PASS lines and the flags (12 + 7 sets carry, 12 − 7 does not).', 'Use the waveform cursor to read Y for each opcode.', 'Synthesize and look at which part takes most of the area.', 'Record the results and submit the report.'],
    observe: ['9 + 5 = 14 and 12 + 7 = 19 → Y = 3 with carry = 1.', 'AND, OR, XOR work bit by bit: 9 & 5 = 1, 9 | 5 = 13, 9 ^ 5 = 12.', 'NOT 9 = 6, 9 << 1 = 2 (bit 4 is lost), 9 >> 1 = 4.'],
  },
  {
    id: 'hdl-asic', short: 'ASIC Flow', title: 'ASIC Flow: MAC Unit', level: 'Advanced', minutes: 30, file: 'mac_unit.v', module: 'mac_unit', symbol: 'MAC',
    design: MAC, tb: MAC_TB, vhdl: MAC_VHD, clock: 100, seq: true,
    aim: 'To take a multiply-accumulate (MAC) unit through the ASIC flow: RTL, simulation, synthesis, timing check against a clock constraint, and floorplan.',
    theory: 'An ASIC is built in steps: RTL design (Verilog) → functional simulation → logic synthesis to the standard-cell library of a technology (e.g. TSMC 180 nm) → static timing analysis against the clock constraint → floorplanning and placement in cell rows → clock tree synthesis → routing → sign-off and GDSII. The MAC unit (acc ← acc + a × b) is the core of DSP filters and neural-network accelerators. Its critical path goes through the multiplier and the accumulator adder; if that delay is longer than the clock period the slack is negative and the design must be pipelined, use a faster technology or run at a lower clock.',
    procedure: ['Read mac_unit.v: an 8 × 8 multiplier feeding a 20-bit accumulator.', 'Compile and run: the testbench accumulates eight products at 100 MHz.', 'Open the Synthesis tab: read the cell counts, area, power and critical path.', 'Set the clock target to 100, 150 and 200 MHz and note the slack. Change the node to 90 nm and 45 nm.', 'Open the Layout tab: see the floorplan (cell rows, core utilisation, I/O pins) and the ASIC flow steps.', 'Record area, power, critical delay and maximum frequency for each node, then submit the report.'],
    observe: ['The multiplier takes most of the area and of the critical path.', 'At 180 nm the MAC meets 100 MHz with positive slack, but fails at 200 MHz.', 'Moving to 90 nm or 45 nm shrinks the area and the delay.'],
  },
]

export const HDL_EXPERIMENTS: HdlExperiment[] = [...DEFS, ...MORE_HDL].map(d => ({
  ...d, lab: 'vlsi' as const, apparatus: d.apparatus || APP,
  params: () => ({ kind: 'hdl' as const, exp: d.id, design: d.design, tb: d.tb, tech: '180' as Tech, clock: d.clock }),
}))
export const hdlExp = (id?: string) => HDL_EXPERIMENTS.find(e => e.id === id) || HDL_EXPERIMENTS[0]
